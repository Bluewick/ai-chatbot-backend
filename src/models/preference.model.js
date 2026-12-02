import pool from "../config/db.js";

const PREFERENCE_COLUMNS = `
  id,
  user_id,
  chatbot_name,
  theme,
  system_persona,
  created_at,
  updated_at
`;

export const create_default_preferences = async (user_id, db_client = pool) => {
  const sql = `
    INSERT INTO user_preferences (user_id)
    VALUES ($1)
    ON CONFLICT (user_id) DO UPDATE
      SET updated_at = user_preferences.updated_at
    RETURNING ${PREFERENCE_COLUMNS};
  `;

  const result = await db_client.query(sql, [user_id]);
  return result.rows[0];
};

export const get_preferences_by_user_id = async (user_id, db_client = pool) => {
  const sql = `
    SELECT ${PREFERENCE_COLUMNS}
    FROM user_preferences
    WHERE user_id = $1
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [user_id]);
  return result.rows[0] || null;
};

export const upsert_preferences = async (
  user_id,
  { chatbot_name, theme, system_persona },
  db_client = pool
) => {
  await create_default_preferences(user_id, db_client);

  const fields = [];
  const values = [];
  let param_index = 1;

  if (chatbot_name !== undefined) {
    fields.push(`chatbot_name = $${param_index++}`);
    values.push(chatbot_name);
  }

  if (theme !== undefined) {
    fields.push(`theme = $${param_index++}`);
    values.push(theme);
  }

  if (system_persona !== undefined) {
    fields.push(`system_persona = $${param_index++}`);
    values.push(system_persona);
  }

  if (fields.length === 0) {
    return get_preferences_by_user_id(user_id, db_client);
  }

  values.push(user_id);

  const sql = `
    UPDATE user_preferences
    SET ${fields.join(", ")}
    WHERE user_id = $${param_index}
    RETURNING ${PREFERENCE_COLUMNS};
  `;

  const result = await db_client.query(sql, values);
  return result.rows[0];
};
