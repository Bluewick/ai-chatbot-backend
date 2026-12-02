import {
  delete_message_feedback,
  get_feedback_by_message_and_user,
  upsert_message_feedback,
} from "../models/feedback.model.js";
import { get_message_with_owner_by_id } from "../models/message.model.js";
import ApiError from "../utils/api_error.util.js";
import { is_valid_uuid } from "../utils/validator.util.js";

const MAX_FEEDBACK_COMMENT_LENGTH = 1000;

const verify_feedback_target_message = async (
  message_id,
  user_id,
  { require_assistant_role = true } = {}
) => {
  if (!is_valid_uuid(message_id)) {
    throw ApiError.validation_error("Invalid message_id.", [
      {
        field: "message_id",
        message: "message_id must be a valid UUID.",
      },
    ]);
  }

  const message = await get_message_with_owner_by_id(message_id);

  if (!message) {
    throw ApiError.not_found("Target message not found.");
  }

  if (message.conversation_owner_id !== user_id) {
    throw ApiError.forbidden(
      "You do not have permission to rate messages in this conversation."
    );
  }

  if (require_assistant_role && message.sender_role !== "assistant") {
    throw ApiError.validation_error(
      "Feedback can only be submitted for AI assistant responses.",
      [
        {
          field: "message_id",
          message: "Target message must have sender_role 'assistant'.",
        },
      ]
    );
  }

  return message;
};

const validate_feedback_fields = ({ rating, comment }) => {
  const errors = [];

  const parsed_rating =
    typeof rating === "number" ? rating : Number.parseInt(rating, 10);

  const is_valid_rating =
    Number.isInteger(parsed_rating) &&
    (parsed_rating === -1 || (parsed_rating >= 1 && parsed_rating <= 5));

  if (!is_valid_rating) {
    errors.push({
      field: "rating",
      message:
        "rating must be an integer: -1 (negative) or 1 to 5 (positive/star score).",
    });
  }

  let clean_comment = null;
  if (comment !== undefined && comment !== null && comment !== "") {
    if (typeof comment !== "string") {
      errors.push({
        field: "comment",
        message: "comment must be a string or null.",
      });
    } else {
      const trimmed = comment.trim();
      if (trimmed.length > MAX_FEEDBACK_COMMENT_LENGTH) {
        errors.push({
          field: "comment",
          message: `comment must not exceed ${MAX_FEEDBACK_COMMENT_LENGTH} characters.`,
        });
      } else {
        clean_comment = trimmed || null;
      }
    }
  }

  if (errors.length > 0) {
    throw ApiError.validation_error("Feedback validation failed.", errors);
  }

  return {
    rating: parsed_rating,
    comment: clean_comment,
  };
};

export const submit_message_feedback_service = async (
  user_id,
  { message_id, rating, comment }
) => {
  await verify_feedback_target_message(message_id, user_id, {
    require_assistant_role: true,
  });

  const validated = validate_feedback_fields({ rating, comment });

  const feedback = await upsert_message_feedback({
    message_id,
    user_id,
    rating: validated.rating,
    comment: validated.comment,
  });

  return { feedback };
};

export const get_message_feedback_service = async (user_id, message_id) => {
  await verify_feedback_target_message(message_id, user_id, {
    require_assistant_role: false,
  });

  const feedback = await get_feedback_by_message_and_user(message_id, user_id);
  return { feedback };
};

export const remove_message_feedback_service = async (user_id, message_id) => {
  await verify_feedback_target_message(message_id, user_id, {
    require_assistant_role: false,
  });

  const deleted = await delete_message_feedback(message_id, user_id);

  if (!deleted) {
    throw ApiError.not_found("No feedback found for this message.");
  }

  return {
    deleted_message_id: message_id,
  };
};
