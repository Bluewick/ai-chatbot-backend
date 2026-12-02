import env_config from "../config/env.config.js";
import {
  get_conversation_by_id,
  touch_conversation_timestamp,
} from "../models/conversation.model.js";
import {
  create_message,
  get_recent_context_messages,
} from "../models/message.model.js";
import ApiError from "../utils/api_error.util.js";
import {
  build_system_instruction,
  generate_ai_response,
  generate_conversation_title,
  is_abort_error,
  stream_ai_response,
} from "./ai.service.js";
import { verify_conversation_ownership } from "./conversation.service.js";
import { get_user_preferences_service } from "./preference.service.js";

const MAX_PROMPT_LENGTH = 16000;

const validate_prompt_content = (content) => {
  if (typeof content !== "string" || content.trim().length === 0) {
    throw ApiError.validation_error("Message content is required.", [
      {
        field: "content",
        message: "content must be a non-empty string.",
      },
    ]);
  }

  const trimmed = content.trim();
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    throw ApiError.validation_error(
      `Message content must not exceed ${MAX_PROMPT_LENGTH} characters.`,
      [
        {
          field: "content",
          message: `content must be at most ${MAX_PROMPT_LENGTH} characters.`,
        },
      ]
    );
  }

  return trimmed;
};

export const send_message_and_get_reply_service = async (
  conversation_id,
  user_id,
  { content, abort_signal } = {}
) => {
  const clean_content = validate_prompt_content(content);
  const conversation = await verify_conversation_ownership(
    conversation_id,
    user_id
  );

  const should_auto_title =
    Number(conversation.message_count) === 0 &&
    conversation.title === "New Conversation";

  const { preferences } = await get_user_preferences_service(user_id);
  const system_instruction = build_system_instruction(preferences);

  const user_message = await create_message({
    conversation_id,
    sender_role: "user",
    content: clean_content,
  });

  await touch_conversation_timestamp(conversation_id);

  const history_messages = await get_recent_context_messages(
    conversation_id,
    env_config.gemini.max_context_messages
  );

  const ai_result = await generate_ai_response({
    model: conversation.model || env_config.gemini.model,
    history_messages,
    system_instruction,
    abort_signal,
  });

  const assistant_message = await create_message({
    conversation_id,
    sender_role: "assistant",
    content: ai_result.content,
    prompt_tokens: ai_result.prompt_tokens,
    completion_tokens: ai_result.completion_tokens,
    latency_ms: ai_result.latency_ms,
  });

  let generated_title;
  if (should_auto_title) {
    generated_title = await generate_conversation_title({
      first_prompt: clean_content,
      model: conversation.model || env_config.gemini.model,
    });
  }

  await touch_conversation_timestamp(
    conversation_id,
    generated_title ? { title: generated_title } : {}
  );

  const updated_conversation = await get_conversation_by_id(conversation_id);

  return {
    conversation: updated_conversation,
    user_message,
    assistant_message,
    was_auto_titled: Boolean(generated_title),
  };
};

export const stream_message_and_reply_service = async (
  conversation_id,
  user_id,
  { content, abort_signal, on_user_message, on_chunk } = {}
) => {
  const clean_content = validate_prompt_content(content);
  const conversation = await verify_conversation_ownership(
    conversation_id,
    user_id
  );

  const should_auto_title =
    Number(conversation.message_count) === 0 &&
    conversation.title === "New Conversation";

  const { preferences } = await get_user_preferences_service(user_id);
  const system_instruction = build_system_instruction(preferences);

  const user_message = await create_message({
    conversation_id,
    sender_role: "user",
    content: clean_content,
  });

  await touch_conversation_timestamp(conversation_id);

  if (typeof on_user_message === "function") {
    await on_user_message(user_message);
  }

  const history_messages = await get_recent_context_messages(
    conversation_id,
    env_config.gemini.max_context_messages
  );

  let final_payload = null;
  let was_aborted = false;

  try {
    const stream = stream_ai_response({
      model: conversation.model || env_config.gemini.model,
      history_messages,
      system_instruction,
      abort_signal,
    });

    for await (const event of stream) {
      if (event.type === "chunk") {
        if (typeof on_chunk === "function") {
          await on_chunk(event.chunk);
        }
      } else if (event.type === "done") {
        final_payload = event;
      }
    }
  } catch (error) {
    if (is_abort_error(error)) {
      was_aborted = true;
      if (error.partial_content && error.partial_content.length > 0) {
        final_payload = {
          content: error.partial_content,
          prompt_tokens: error.prompt_tokens ?? null,
          completion_tokens: error.completion_tokens ?? null,
          latency_ms: error.latency_ms ?? null,
        };
      }
    } else {
      throw error;
    }
  }

  let assistant_message = null;
  if (final_payload && final_payload.content) {
    assistant_message = await create_message({
      conversation_id,
      sender_role: "assistant",
      content: final_payload.content,
      prompt_tokens: final_payload.prompt_tokens,
      completion_tokens: final_payload.completion_tokens,
      latency_ms: final_payload.latency_ms,
    });
  }

  let generated_title;
  if (should_auto_title && !was_aborted) {
    generated_title = await generate_conversation_title({
      first_prompt: clean_content,
      model: conversation.model || env_config.gemini.model,
    });
  }

  await touch_conversation_timestamp(
    conversation_id,
    generated_title ? { title: generated_title } : {}
  );

  const updated_conversation = await get_conversation_by_id(conversation_id);

  return {
    conversation: updated_conversation,
    user_message,
    assistant_message,
    was_aborted,
    was_auto_titled: Boolean(generated_title),
  };
};
