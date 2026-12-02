import bcrypt from "bcrypt";
import { with_transaction } from "../config/db.js";
import {
  create_default_preferences_for_user,
  create_user,
  get_user_by_email,
  get_user_with_preferences_by_id,
  update_last_login,
} from "../models/user.model.js";
import ApiError from "../utils/api_error.util.js";
import { generate_token } from "../utils/jwt.util.js";

const BCRYPT_SALT_ROUNDS = 10;

export const register_user_service = async ({ full_name, email, password }) => {
  const normalized_email = email.toLowerCase();
  const existing_user = await get_user_by_email(normalized_email);

  if (existing_user) {
    throw ApiError.conflict("An account with this email already exists.");
  }

  const password_hash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const created_data = await with_transaction(async (client) => {
    const new_user = await create_user(
      {
        full_name,
        email: normalized_email,
        password_hash,
        role: "user",
      },
      client
    );

    const preferences = await create_default_preferences_for_user(
      new_user.id,
      client
    );

    const updated_user = await update_last_login(new_user.id, client);

    return {
      user: {
        ...updated_user,
        preferences: {
          id: preferences.id,
          chatbot_name: preferences.chatbot_name,
          theme: preferences.theme,
          system_persona: preferences.system_persona,
          updated_at: preferences.updated_at,
        },
      },
    };
  });

  const token = generate_token(created_data.user);

  return {
    user: created_data.user,
    token,
  };
};

export const login_user_service = async ({ email, password }) => {
  const normalized_email = email.toLowerCase();
  const user_record = await get_user_by_email(normalized_email);

  if (!user_record) {
    throw ApiError.unauthorized("Invalid email or password.");
  }

  const is_password_valid = await bcrypt.compare(
    password,
    user_record.password_hash
  );

  if (!is_password_valid) {
    throw ApiError.unauthorized("Invalid email or password.");
  }

  if (!user_record.is_active) {
    throw ApiError.forbidden("Your account has been deactivated.");
  }

  await update_last_login(user_record.id);
  await create_default_preferences_for_user(user_record.id);
  const user_with_preferences = await get_user_with_preferences_by_id(
    user_record.id
  );

  const token = generate_token(user_with_preferences);

  return {
    user: user_with_preferences,
    token,
  };
};

export const get_authenticated_session_service = async (user_id) => {
  await create_default_preferences_for_user(user_id);
  const user = await get_user_with_preferences_by_id(user_id);

  if (!user) {
    throw ApiError.not_found("User account not found.");
  }

  return { user };
};
