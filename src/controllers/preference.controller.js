import {
  get_user_preferences_service,
  update_user_preferences_service,
} from "../services/preference.service.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";

export const get_preferences = async_handler(async (req, res) => {
  const result = await get_user_preferences_service(req.user.id);

  return send_success(res, {
    status_code: 200,
    message: "User preferences retrieved successfully.",
    data: result,
  });
});

export const update_preferences = async_handler(async (req, res) => {
  const result = await update_user_preferences_service(req.user.id, req.body);

  return send_success(res, {
    status_code: 200,
    message: "User preferences updated successfully.",
    data: result,
  });
});
