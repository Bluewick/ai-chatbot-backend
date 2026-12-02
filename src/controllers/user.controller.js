import {
  change_my_password_service,
  get_my_profile_service,
  update_my_profile_service,
} from "../services/user.service.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";

export const get_my_profile = async_handler(async (req, res) => {
  const result = await get_my_profile_service(req.user.id);

  return send_success(res, {
    status_code: 200,
    message: "User profile retrieved successfully.",
    data: result,
  });
});

export const update_my_profile = async_handler(async (req, res) => {
  const result = await update_my_profile_service(req.user.id, req.body);

  return send_success(res, {
    status_code: 200,
    message: "User profile updated successfully.",
    data: result,
  });
});

export const change_my_password = async_handler(async (req, res) => {
  const result = await change_my_password_service(req.user.id, req.body);

  return send_success(res, {
    status_code: 200,
    message: "Password updated successfully.",
    data: result,
  });
});
