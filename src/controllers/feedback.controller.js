import {
  get_message_feedback_service,
  remove_message_feedback_service,
  submit_message_feedback_service,
} from "../services/feedback.service.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";

export const submit_feedback = async_handler(async (req, res) => {
  const message_id =
    req.params.messageId ?? req.body?.message_id ?? req.body?.messageId;

  const result = await submit_message_feedback_service(req.user.id, {
    message_id,
    rating: req.body?.rating,
    comment: req.body?.comment,
  });

  return send_success(res, {
    status_code: 200,
    message: "Message feedback saved successfully.",
    data: result,
  });
});

export const get_feedback = async_handler(async (req, res) => {
  const result = await get_message_feedback_service(
    req.user.id,
    req.params.messageId
  );

  return send_success(res, {
    status_code: 200,
    message: "Message feedback retrieved successfully.",
    data: result,
  });
});

export const delete_feedback = async_handler(async (req, res) => {
  const result = await remove_message_feedback_service(
    req.user.id,
    req.params.messageId
  );

  return send_success(res, {
    status_code: 200,
    message: "Message feedback removed successfully.",
    data: result,
  });
});
