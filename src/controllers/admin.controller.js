import {
  get_admin_overview_service,
  get_admin_usage_service,
  list_admin_feedback_service,
  list_admin_users_service,
  update_admin_user_status_service,
} from "../services/admin.service.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";

export const get_analytics_overview = async_handler(async (_req, res) => {
  const result = await get_admin_overview_service();

  return send_success(res, {
    status_code: 200,
    message: "Admin analytics overview retrieved successfully.",
    data: result,
  });
});

export const get_analytics_usage = async_handler(async (req, res) => {
  const result = await get_admin_usage_service(req.query);

  return send_success(res, {
    status_code: 200,
    message: "Admin usage analytics retrieved successfully.",
    data: result,
  });
});

export const get_admin_users = async_handler(async (req, res) => {
  const result = await list_admin_users_service(req.query);

  return send_success(res, {
    status_code: 200,
    message: "Users retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

export const patch_admin_user_status = async_handler(async (req, res) => {
  const result = await update_admin_user_status_service(
    req.user.id,
    req.params.id,
    req.body
  );

  return send_success(res, {
    status_code: 200,
    message: "User status updated successfully.",
    data: result,
  });
});

export const get_admin_feedback = async_handler(async (req, res) => {
  const result = await list_admin_feedback_service(req.query);

  return send_success(res, {
    status_code: 200,
    message: "User feedback retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});
