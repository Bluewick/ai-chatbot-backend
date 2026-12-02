import pool from "../config/db.js";

const PUBLIC_USER_COLUMNS = `
  id,
  full_name,
  email,
  role,
  is_active,
  last_login_at,
  created_at,
  updated_at
`;

export const create_user = async (
  { full_name, email, password_hash, role = "user" },
  db_client = pool
) => {
  const sql = `
    INSERT INTO users (full_name, email, password_hash, role)
    VALUES ($1, $2, $3, $4)
    RETURNING ${PUBLIC_USER_COLUMNS};
  `;

  const values = [full_name, email.toLowerCase(), password_hash, role];
  const result = await db_client.query(sql, values);
  return result.rows[0];
};

export const create_default_preferences_for_user = async (
  user_id,
  db_client = pool
) => {
  const sql = `
    INSERT INTO user_preferences (user_id)
    VALUES ($1)
    ON CONFLICT (user_id) DO UPDATE
      SET updated_at = user_preferences.updated_at
    RETURNING id, user_id, chatbot_name, theme, system_persona, created_at, updated_at;
  `;

  const result = await db_client.query(sql, [user_id]);
  return result.rows[0];
};

export const get_user_by_email = async (email, db_client = pool) => {
  const sql = `
    SELECT
      id,
      full_name,
      email,
      password_hash,
      role,
      is_active,
      last_login_at,
      created_at,
      updated_at
    FROM users
    WHERE LOWER(email) = LOWER($1)
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [email]);
  return result.rows[0] || null;
};

export const get_user_by_id = async (id, db_client = pool) => {
  const sql = `
    SELECT ${PUBLIC_USER_COLUMNS}
    FROM users
    WHERE id = $1
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [id]);
  return result.rows[0] || null;
};

export const get_user_with_preferences_by_id = async (id, db_client = pool) => {
  const sql = `
    SELECT
      u.id,
      u.full_name,
      u.email,
      u.role,
      u.is_active,
      u.last_login_at,
      u.created_at,
      u.updated_at,
      CASE
        WHEN up.id IS NOT NULL THEN json_build_object(
          'id', up.id,
          'chatbot_name', up.chatbot_name,
          'theme', up.theme,
          'system_persona', up.system_persona,
          'updated_at', up.updated_at
        )
        ELSE NULL
      END AS preferences
    FROM users u
    LEFT JOIN user_preferences up ON up.user_id = u.id
    WHERE u.id = $1
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [id]);
  return result.rows[0] || null;
};

export const get_user_with_password_by_id = async (id, db_client = pool) => {
  const sql = `
    SELECT
      id,
      full_name,
      email,
      password_hash,
      role,
      is_active,
      last_login_at,
      created_at,
      updated_at
    FROM users
    WHERE id = $1
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [id]);
  return result.rows[0] || null;
};

export const update_last_login = async (id, db_client = pool) => {
  const sql = `
    UPDATE users
    SET last_login_at = CURRENT_TIMESTAMP
    WHERE id = $1
    RETURNING ${PUBLIC_USER_COLUMNS};
  `;

  const result = await db_client.query(sql, [id]);
  return result.rows[0] || null;
};

export const update_user_profile = async (
  id,
  { full_name, email },
  db_client = pool
) => {
  const fields = [];
  const values = [];
  let param_index = 1;

  if (full_name !== undefined) {
    fields.push(`full_name = $${param_index++}`);
    values.push(full_name);
  }

  if (email !== undefined) {
    fields.push(`email = $${param_index++}`);
    values.push(email.toLowerCase());
  }

  if (fields.length === 0) {
    return get_user_by_id(id, db_client);
  }

  values.push(id);

  const sql = `
    UPDATE users
    SET ${fields.join(", ")}
    WHERE id = $${param_index}
    RETURNING ${PUBLIC_USER_COLUMNS};
  `;

  const result = await db_client.query(sql, values);
  return result.rows[0] || null;
};

export const update_user_password = async (
  id,
  password_hash,
  db_client = pool
) => {
  const sql = `
    UPDATE users
    SET password_hash = $1
    WHERE id = $2
    RETURNING ${PUBLIC_USER_COLUMNS};
  `;

  const result = await db_client.query(sql, [password_hash, id]);
  return result.rows[0] || null;
};
