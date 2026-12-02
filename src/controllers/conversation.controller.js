import {
  create_conversation_service,
  delete_conversation_service,
  get_conversation_detail_service,
  get_conversation_messages_service,
  list_user_conversations_service,
  update_conversation_service,
} from "../services/conversation.service.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";

export const create_new_conversation = async_handler(async (req, res) => {
  const result = await create_conversation_service(req.user.id, req.body || {});

  return send_success(res, {
    status_code: 201,
    message: "Conversation created successfully.",
    data: result,
  });
});

export const list_conversations = async_handler(async (req, res) => {
  const result = await list_user_conversations_service(req.user.id, req.query);

  return send_success(res, {
    status_code: 200,
    message: "Conversations retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

export const get_conversation = async_handler(async (req, res) => {
  const result = await get_conversation_detail_service(
    req.params.id,
    req.user.id,
    req.query
  );

  return send_success(res, {
    status_code: 200,
    message: "Conversation retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

export const list_conversation_messages = async_handler(async (req, res) => {
  const result = await get_conversation_messages_service(
    req.params.id,
    req.user.id,
    req.query
  );

  return send_success(res, {
    status_code: 200,
    message: "Conversation messages retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

export const update_conversation_details = async_handler(async (req, res) => {
  const result = await update_conversation_service(
    req.params.id,
    req.user.id,
    req.body
  );

  return send_success(res, {
    status_code: 200,
    message: "Conversation updated successfully.",
    data: result,
  });
});

export const remove_conversation = async_handler(async (req, res) => {
  const result = await delete_conversation_service(req.params.id, req.user.id);

  return send_success(res, {
    status_code: 200,
    message: "Conversation deleted successfully.",
    data: result,
  });
});
