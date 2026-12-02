import env_config from "../config/env.config.js";
import {
  create_conversation,
  delete_conversation,
  get_conversation_by_id,
  list_conversations_by_user,
  update_conversation,
} from "../models/conversation.model.js";
import { get_messages_by_conversation } from "../models/message.model.js";
import ApiError from "../utils/api_error.util.js";
import { build_pagination_meta } from "../utils/response.util.js";
import { parse_pagination_query } from "../utils/validator.util.js";

const parse_archived_filter = (raw_value) => {
  if (raw_value === undefined || raw_value === null || raw_value === "") {
    return false;
  }

  const normalized = String(raw_value).trim().toLowerCase();
  if (normalized === "true" || normalized === "1") {
    return true;
  }
  if (normalized === "false" || normalized === "0") {
    return false;
  }
  if (normalized === "all") {
    return null;
  }

  throw ApiError.validation_error("Invalid is_archived query parameter.", [
    {
      field: "is_archived",
      location: "query",
      message: "is_archived must be 'true', 'false', or 'all'.",
    },
  ]);
};

export const verify_conversation_ownership = async (
  conversation_id,
  user_id
) => {
  const conversation = await get_conversation_by_id(conversation_id);

  if (!conversation) {
    throw ApiError.not_found("Conversation not found.");
  }

  if (conversation.user_id !== user_id) {
    throw ApiError.forbidden(
      "You do not have permission to access this conversation."
    );
  }

  return conversation;
};

export const create_conversation_service = async (
  user_id,
  { title, model } = {}
) => {
  const clean_title =
    typeof title === "string" && title.trim().length > 0
      ? title.trim()
      : "New Conversation";

  const clean_model =
    typeof model === "string" && model.trim().length > 0
      ? model.trim()
      : env_config.gemini.model;

  const conversation = await create_conversation({
    user_id,
    title: clean_title,
    model: clean_model,
  });

  return { conversation };
};

export const list_user_conversations_service = async (user_id, query = {}) => {
  const { page, limit, offset } = parse_pagination_query(query, {
    default_limit: 20,
    max_limit: 100,
  });

  const is_archived = parse_archived_filter(
    query.is_archived ?? query.isArchived
  );

  const raw_search = query.q ?? query.search ?? "";
  if (typeof raw_search === "string" && raw_search.length > 200) {
    throw ApiError.validation_error("Search query is too long.", [
      {
        field: "q",
        location: "query",
        message: "Search query must not exceed 200 characters.",
      },
    ]);
  }

  const { conversations, total } = await list_conversations_by_user(user_id, {
    is_archived,
    search_query: typeof raw_search === "string" ? raw_search : "",
    limit,
    offset,
  });

  return {
    data: { conversations },
    meta: build_pagination_meta({ page, limit, total }),
  };
};

export const get_conversation_detail_service = async (
  conversation_id,
  user_id,
  query = {}
) => {
  const conversation = await verify_conversation_ownership(
    conversation_id,
    user_id
  );

  const { page, limit, offset } = parse_pagination_query(query, {
    default_limit: 50,
    max_limit: 200,
  });

  const { messages, total } = await get_messages_by_conversation(
    conversation_id,
    {
      user_id,
      limit,
      offset,
    }
  );

  return {
    data: {
      conversation,
      messages,
    },
    meta: build_pagination_meta({ page, limit, total }),
  };
};

export const get_conversation_messages_service = async (
  conversation_id,
  user_id,
  query = {}
) => {
  await verify_conversation_ownership(conversation_id, user_id);

  const { page, limit, offset } = parse_pagination_query(query, {
    default_limit: 50,
    max_limit: 200,
  });

  const { messages, total } = await get_messages_by_conversation(
    conversation_id,
    {
      user_id,
      limit,
      offset,
    }
  );

  return {
    data: { messages },
    meta: build_pagination_meta({ page, limit, total }),
  };
};

export const update_conversation_service = async (
  conversation_id,
  user_id,
  { title, is_archived }
) => {
  await verify_conversation_ownership(conversation_id, user_id);

  if (title === undefined && is_archived === undefined) {
    throw ApiError.validation_error(
      "At least one field (title or is_archived) must be provided.",
      [
        {
          field: "body",
          message: "Provide title and/or is_archived to update conversation.",
        },
      ]
    );
  }

  await update_conversation(conversation_id, { title, is_archived });
  const updated = await get_conversation_by_id(conversation_id);

  return { conversation: updated };
};

export const delete_conversation_service = async (conversation_id, user_id) => {
  await verify_conversation_ownership(conversation_id, user_id);
  await delete_conversation(conversation_id);

  return { deleted_id: conversation_id };
};
