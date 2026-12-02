import { send_message_and_get_reply_service } from "../services/chat.service.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";

export const send_conversation_message = async_handler(async (req, res) => {
  const result = await send_message_and_get_reply_service(
    req.params.id,
    req.user.id,
    {
      content: req.body.content,
    }
  );

  return send_success(res, {
    status_code: 201,
    message: "Message processed and AI response generated successfully.",
    data: {
      conversation: result.conversation,
      user_message: result.user_message,
      assistant_message: result.assistant_message,
    },
  });
});
