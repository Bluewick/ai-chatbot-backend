import {
  create_default_preferences,
  get_preferences_by_user_id,
  upsert_preferences,
} from "../models/preference.model.js";
import ApiError from "../utils/api_error.util.js";

const ALLOWED_THEMES = ["light", "dark", "system"];
const MAX_CHATBOT_NAME_LENGTH = 50;
const MAX_SYSTEM_PERSONA_LENGTH = 500;

export const get_user_preferences_service = async (user_id) => {
  let preferences = await get_preferences_by_user_id(user_id);

  if (!preferences) {
    preferences = await create_default_preferences(user_id);
  }

  return { preferences };
};

export const update_user_preferences_service = async (user_id, payload = {}) => {
  const has_chatbot_name = Object.prototype.hasOwnProperty.call(
    payload,
    "chatbot_name"
  );
  const has_theme = Object.prototype.hasOwnProperty.call(payload, "theme");
  const has_system_persona = Object.prototype.hasOwnProperty.call(
    payload,
    "system_persona"
  );

  if (!has_chatbot_name && !has_theme && !has_system_persona) {
    throw ApiError.validation_error(
      "At least one preference field (chatbot_name, theme, or system_persona) must be provided.",
      [
        {
          field: "body",
          message:
            "Provide chatbot_name, theme, and/or system_persona to update preferences.",
        },
      ]
    );
  }

  const updates = {};
  const validation_errors = [];

  if (has_chatbot_name) {
    if (typeof payload.chatbot_name !== "string") {
      validation_errors.push({
        field: "chatbot_name",
        message: "chatbot_name must be a string.",
      });
    } else {
      const trimmed_name = payload.chatbot_name.trim();
      if (trimmed_name.length < 1 || trimmed_name.length > MAX_CHATBOT_NAME_LENGTH) {
        validation_errors.push({
          field: "chatbot_name",
          message: `chatbot_name must be between 1 and ${MAX_CHATBOT_NAME_LENGTH} characters.`,
        });
      } else {
        updates.chatbot_name = trimmed_name;
      }
    }
  }

  if (has_theme) {
    if (typeof payload.theme !== "string") {
      validation_errors.push({
        field: "theme",
        message: "theme must be a string.",
      });
    } else {
      const normalized_theme = payload.theme.trim().toLowerCase();
      if (!ALLOWED_THEMES.includes(normalized_theme)) {
        validation_errors.push({
          field: "theme",
          message: `theme must be one of: ${ALLOWED_THEMES.join(", ")}.`,
        });
      } else {
        updates.theme = normalized_theme;
      }
    }
  }

  if (has_system_persona) {
    if (payload.system_persona === null || payload.system_persona === "") {
      updates.system_persona = null;
    } else if (typeof payload.system_persona !== "string") {
      validation_errors.push({
        field: "system_persona",
        message: "system_persona must be a string or null.",
      });
    } else {
      const trimmed_persona = payload.system_persona.trim();
      if (trimmed_persona.length > MAX_SYSTEM_PERSONA_LENGTH) {
        validation_errors.push({
          field: "system_persona",
          message: `system_persona must not exceed ${MAX_SYSTEM_PERSONA_LENGTH} characters.`,
        });
      } else {
        updates.system_persona = trimmed_persona || null;
      }
    }
  }

  if (validation_errors.length > 0) {
    throw ApiError.validation_error(
      "Preference validation failed.",
      validation_errors
    );
  }

  const preferences = await upsert_preferences(user_id, updates);
  return { preferences };
};
