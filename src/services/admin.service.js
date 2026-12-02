import {
  get_daily_usage_metrics,
  get_overview_metrics,
  list_admin_feedback,
  list_admin_users,
  update_admin_user_status,
} from "../models/admin.model.js";
import { get_user_by_id } from "../models/user.model.js";
import ApiError from "../utils/api_error.util.js";
import { build_pagination_meta } from "../utils/response.util.js";
import { parse_pagination_query } from "../utils/validator.util.js";

const ALLOWED_ROLES = ["user", "admin"];

const parse_usage_window_days = (query = {}) => {
  if (query.days !== undefined) {
    const parsed = Number.parseInt(query.days, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 90) {
      throw ApiError.validation_error("Invalid days query parameter.", [
        {
          field: "days",
          location: "query",
          message: "days must be an integer between 1 and 90.",
        },
      ]);
    }
    return parsed;
  }

  const raw_window = String(query.window || "7d").trim().toLowerCase();
  const match = raw_window.match(/^(\d{1,2})d$/);
  if (!match) {
    throw ApiError.validation_error("Invalid window query parameter.", [
      {
        field: "window",
        location: "query",
        message: "window must follow the format '<days>d' (e.g., '7d', '30d').",
      },
    ]);
  }

  const days = Number.parseInt(match[1], 10);
  if (days < 1 || days > 90) {
    throw ApiError.validation_error("Invalid window range.", [
      {
        field: "window",
        location: "query",
        message: "window must be between 1d and 90d.",
      },
    ]);
  }

  return days;
};

export const get_admin_overview_service = async () => {
  const overview = await get_overview_metrics();
  return { overview };
};

export const get_admin_usage_service = async (query = {}) => {
  const days = parse_usage_window_days(query);
  const series = await get_daily_usage_metrics(days);

  return {
    window_days: days,
    series,
  };
};

export const list_admin_users_service = async (query = {}) => {
  const { page, limit, offset } = parse_pagination_query(query, {
    default_limit: 20,
    max_limit: 100,
  });

  let role = null;
  if (query.role !== undefined && query.role !== "") {
    const normalized_role = String(query.role).trim().toLowerCase();
    if (!ALLOWED_ROLES.includes(normalized_role)) {
      throw ApiError.validation_error("Invalid role filter.", [
        {
          field: "role",
          location: "query",
          message: `role must be one of: ${ALLOWED_ROLES.join(", ")}.`,
        },
      ]);
    }
    role = normalized_role;
  }

  let is_active = null;
  const raw_active = query.is_active ?? query.isActive;
  if (raw_active !== undefined && raw_active !== "") {
    const normalized_active = String(raw_active).trim().toLowerCase();
    if (normalized_active === "true" || normalized_active === "1") {
      is_active = true;
    } else if (normalized_active === "false" || normalized_active === "0") {
      is_active = false;
    } else {
      throw ApiError.validation_error("Invalid is_active filter.", [
        {
          field: "is_active",
          location: "query",
          message: "is_active must be 'true' or 'false'.",
        },
      ]);
    }
  }

  const search_query = typeof query.q === "string" ? query.q : "";

  const { users, total } = await list_admin_users({
    search_query,
    role,
    is_active,
    limit,
    offset,
  });

  return {
    data: { users },
    meta: build_pagination_meta({ page, limit, total }),
  };
};

export const update_admin_user_status_service = async (
  acting_admin_id,
  target_user_id,
  { is_active, role }
) => {
  if (is_active === undefined && role === undefined) {
    throw ApiError.validation_error(
      "At least one field (is_active or role) must be provided.",
      [
        {
          field: "body",
          message: "Provide is_active and/or role to update user status.",
        },
      ]
    );
  }

  const target_user = await get_user_by_id(target_user_id);
  if (!target_user) {
    throw ApiError.not_found("Target user not found.");
  }

  if (acting_admin_id === target_user_id) {
    if (is_active === false) {
      throw ApiError.bad_request(
        "Administrators cannot deactivate their own account."
      );
    }
    if (role !== undefined && role !== "admin") {
      throw ApiError.bad_request(
        "Administrators cannot remove their own admin role."
      );
    }
  }

  const updated_user = await update_admin_user_status(target_user_id, {
    is_active,
    role,
  });

  return { user: updated_user };
};

export const list_admin_feedback_service = async (query = {}) => {
  const { page, limit, offset } = parse_pagination_query(query, {
    default_limit: 20,
    max_limit: 100,
  });

  let sentiment = null;
  if (query.sentiment !== undefined && query.sentiment !== "") {
    const normalized_sentiment = String(query.sentiment).trim().toLowerCase();
    if (!["positive", "negative"].includes(normalized_sentiment)) {
      throw ApiError.validation_error("Invalid sentiment filter.", [
        {
          field: "sentiment",
          location: "query",
          message: "sentiment must be 'positive' or 'negative'.",
        },
      ]);
    }
    sentiment = normalized_sentiment;
  }

  let rating = null;
  if (query.rating !== undefined && query.rating !== "") {
    const parsed_rating = Number.parseInt(query.rating, 10);
    const valid =
      Number.isInteger(parsed_rating) &&
      (parsed_rating === -1 || (parsed_rating >= 1 && parsed_rating <= 5));
    if (!valid) {
      throw ApiError.validation_error("Invalid rating filter.", [
        {
          field: "rating",
          location: "query",
          message: "rating must be -1 or an integer between 1 and 5.",
        },
      ]);
    }
    rating = parsed_rating;
  }

  const { feedback, total } = await list_admin_feedback({
    sentiment,
    rating,
    limit,
    offset,
  });

  return {
    data: { feedback },
    meta: build_pagination_meta({ page, limit, total }),
  };
};
