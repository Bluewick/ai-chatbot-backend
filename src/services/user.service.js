import bcrypt from "bcrypt";
import {
  create_default_preferences_for_user,
  get_user_by_email,
  get_user_with_password_by_id,
  get_user_with_preferences_by_id,
  update_user_password,
  update_user_profile,
} from "../models/user.model.js";
import ApiError from "../utils/api_error.util.js";

const BCRYPT_SALT_ROUNDS = 10;

export const get_my_profile_service = async (user_id) => {
  await create_default_preferences_for_user(user_id);
  const user = await get_user_with_preferences_by_id(user_id);

  if (!user) {
    throw ApiError.not_found("User profile not found.");
  }

  return { user };
};

export const update_my_profile_service = async (
  user_id,
  { full_name, email }
) => {
  if (full_name === undefined && email === undefined) {
    throw ApiError.validation_error(
      "At least one field (full_name or email) must be provided.",
      [
        {
          field: "body",
          message: "Provide full_name and/or email to update profile.",
        },
      ]
    );
  }

  const current_user = await get_user_with_preferences_by_id(user_id);
  if (!current_user) {
    throw ApiError.not_found("User profile not found.");
  }

  let normalized_email;
  if (email !== undefined) {
    normalized_email = email.toLowerCase();
    if (normalized_email !== current_user.email.toLowerCase()) {
      const existing_email_owner = await get_user_by_email(normalized_email);
      if (existing_email_owner && existing_email_owner.id !== user_id) {
        throw ApiError.conflict("Email address is already in use.");
      }
    }
  }

  await update_user_profile(user_id, {
    full_name,
    email: normalized_email,
  });

  const updated_user = await get_user_with_preferences_by_id(user_id);
  return { user: updated_user };
};

export const change_my_password_service = async (
  user_id,
  { current_password, new_password }
) => {
  if (current_password === new_password) {
    throw ApiError.validation_error(
      "New password must be different from your current password.",
      [
        {
          field: "new_password",
          message: "New password cannot match current password.",
        },
      ]
    );
  }

  const user_record = await get_user_with_password_by_id(user_id);
  if (!user_record) {
    throw ApiError.not_found("User account not found.");
  }

  const is_current_valid = await bcrypt.compare(
    current_password,
    user_record.password_hash
  );

  if (!is_current_valid) {
    throw ApiError.unauthorized("Current password is incorrect.");
  }

  const new_password_hash = await bcrypt.hash(new_password, BCRYPT_SALT_ROUNDS);
  await update_user_password(user_id, new_password_hash);

  return { updated: true };
};
