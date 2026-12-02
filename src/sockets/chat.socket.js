import { consume_rate_limit_bucket } from "../middleware/rate_limit.middleware.js";
import { verify_conversation_ownership } from "../services/conversation.service.js";
import { stream_message_and_reply_service } from "../services/chat.service.js";
import ApiError, { ERROR_CODES } from "../utils/api_error.util.js";
import { is_valid_uuid } from "../utils/validator.util.js";

// Keyed by `${user_id}:${conversation_id}` -> AbortController
const active_generation_streams = new Map();

export const get_conversation_room = (conversation_id) =>
  `conversation:${conversation_id}`;

export const get_user_room = (user_id) => `user:${user_id}`;

const format_socket_error = (error, conversation_id = null) => {
  if (error instanceof ApiError) {
    return {
      code: error.code,
      message: error.message,
      details: error.details,
      ...(conversation_id ? { conversation_id } : {}),
    };
  }

  return {
    code: ERROR_CODES.INTERNAL_ERROR,
    message: error?.message || "An unexpected real-time chat error occurred.",
    details: [],
    ...(conversation_id ? { conversation_id } : {}),
  };
};

const emit_socket_error = (socket, ack, error, conversation_id = null) => {
  const error_payload = format_socket_error(error, conversation_id);
  socket.emit("chat:error", error_payload);

  if (typeof ack === "function") {
    ack({
      success: false,
      error: error_payload,
    });
  }
};

const extract_conversation_id = (payload = {}) => {
  if (!payload || typeof payload !== "object") {
    return undefined;
  }
  return payload.conversation_id ?? payload.conversationId;
};

export const register_chat_socket_handlers = (io, socket) => {
  const user_id = socket.user.id;

  socket.on("chat:join", async (payload = {}, ack) => {
    const conversation_id = extract_conversation_id(payload);

    try {
      if (!is_valid_uuid(conversation_id)) {
        throw ApiError.validation_error("Invalid conversation_id.", [
          {
            field: "conversation_id",
            message: "conversation_id must be a valid UUID.",
          },
        ]);
      }

      const conversation = await verify_conversation_ownership(
        conversation_id,
        user_id
      );

      const room = get_conversation_room(conversation_id);
      await socket.join(room);

      if (typeof ack === "function") {
        ack({
          success: true,
          message: "Joined conversation room.",
          data: { conversation },
        });
      }
    } catch (error) {
      emit_socket_error(socket, ack, error, conversation_id);
    }
  });

  socket.on("chat:leave", async (payload = {}, ack) => {
    const conversation_id = extract_conversation_id(payload);

    try {
      if (!is_valid_uuid(conversation_id)) {
        throw ApiError.validation_error("Invalid conversation_id.", [
          {
            field: "conversation_id",
            message: "conversation_id must be a valid UUID.",
          },
        ]);
      }

      const room = get_conversation_room(conversation_id);
      await socket.leave(room);

      if (typeof ack === "function") {
        ack({
          success: true,
          message: "Left conversation room.",
          data: { conversation_id },
        });
      }
    } catch (error) {
      emit_socket_error(socket, ack, error, conversation_id);
    }
  });

  socket.on("chat:stop_generation", (payload = {}, ack) => {
    const conversation_id = extract_conversation_id(payload);

    if (!is_valid_uuid(conversation_id)) {
      return emit_socket_error(
        socket,
        ack,
        ApiError.validation_error("Invalid conversation_id.", [
          {
            field: "conversation_id",
            message: "conversation_id must be a valid UUID.",
          },
        ]),
        conversation_id
      );
    }

    const stream_key = `${user_id}:${conversation_id}`;
    const controller = active_generation_streams.get(stream_key);
    const stopped = Boolean(controller);

    if (controller) {
      controller.abort();
    }

    if (typeof ack === "function") {
      ack({
        success: true,
        message: stopped
          ? "AI generation cancellation requested."
          : "No active generation stream for this conversation.",
        data: { conversation_id, stopped },
      });
    }
  });

  socket.on("chat:send_message", async (payload = {}, ack) => {
    const conversation_id = extract_conversation_id(payload);
    const content =
      payload?.content ?? payload?.prompt ?? payload?.message ?? "";

    if (!is_valid_uuid(conversation_id)) {
      return emit_socket_error(
        socket,
        ack,
        ApiError.validation_error("Invalid conversation_id.", [
          {
            field: "conversation_id",
            message: "conversation_id must be a valid UUID.",
          },
        ]),
        conversation_id
      );
    }

    const rate_status = consume_rate_limit_bucket(`ai_chat:${user_id}`, {
      window_ms: 60_000,
      max_requests: 30,
    });

    if (!rate_status.allowed) {
      return emit_socket_error(
        socket,
        ack,
        ApiError.rate_limited(
          "AI message rate limit reached. Please wait a moment before sending more prompts.",
          [{ retry_after_seconds: rate_status.retry_after_seconds }]
        ),
        conversation_id
      );
    }

    const stream_key = `${user_id}:${conversation_id}`;
    if (active_generation_streams.has(stream_key)) {
      return emit_socket_error(
        socket,
        ack,
        ApiError.conflict(
          "An AI response is already being generated for this conversation."
        ),
        conversation_id
      );
    }

    const abort_controller = new AbortController();
    active_generation_streams.set(stream_key, abort_controller);

    const room = get_conversation_room(conversation_id);
    const user_room = get_user_room(user_id);
    let typing_started = false;

    try {
      await verify_conversation_ownership(conversation_id, user_id);
      await socket.join(room);

      const result = await stream_message_and_reply_service(
        conversation_id,
        user_id,
        {
          content,
          abort_signal: abort_controller.signal,
          on_user_message: async (user_message) => {
            io.to(room).emit("chat:user_message", {
              conversation_id,
              message: user_message,
            });

            typing_started = true;
            io.to(room).emit("chat:ai_typing", {
              conversation_id,
              is_typing: true,
            });

            if (typeof ack === "function") {
              ack({
                success: true,
                message: "User message accepted; streaming AI response.",
                data: {
                  conversation_id,
                  user_message,
                },
              });
            }
          },
          on_chunk: async (chunk) => {
            io.to(room).emit("chat:ai_chunk", {
              conversation_id,
              chunk,
            });
          },
        }
      );

      if (typing_started) {
        typing_started = false;
        io.to(room).emit("chat:ai_typing", {
          conversation_id,
          is_typing: false,
        });
      }

      io.to(room).emit("chat:ai_complete", {
        conversation_id,
        message: result.assistant_message,
        conversation: result.conversation,
        was_aborted: result.was_aborted,
      });

      io.to(user_room).emit("conversation:updated", {
        conversation: result.conversation,
      });
    } catch (error) {
      if (typing_started) {
        io.to(room).emit("chat:ai_typing", {
          conversation_id,
          is_typing: false,
        });
      }

      // Only invoke ack if on_user_message had not already acknowledged
      const ack_to_call = typing_started ? undefined : ack;
      emit_socket_error(socket, ack_to_call, error, conversation_id);
    } finally {
      active_generation_streams.delete(stream_key);
    }
  });
};
