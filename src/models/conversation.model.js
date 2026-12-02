import pool from "../config/db.js";
import env_config from "../config/env.config.js";

const CONVERSATION_COLUMNS = `
  id,
  user_id,
  title,
  model,
  is_archived,
  last_message_at,
  created_at,
  updated_at
`;

export const create_conversation = async (
  { user_id, title = "New Conversation", model = env_config.gemini.model },
  db_client = pool
) => {
  const sql = `
    INSERT INTO conversations (user_id, title, model)
    VALUES ($1, $2, $3)
    RETURNING ${CONVERSATION_COLUMNS};
  `;

  const result = await db_client.query(sql, [user_id, title, model]);
  return {
    ...result.rows[0],
    message_count: 0,
    last_message_preview: null,
  };
};

export const get_conversation_by_id = async (id, db_client = pool) => {
  const sql = `
    SELECT
      c.id,
      c.user_id,
      c.title,
      c.model,
      c.is_archived,
      c.last_message_at,
      c.created_at,
      c.updated_at,
      (
        SELECT COUNT(*)::int
        FROM messages m
        WHERE m.conversation_id = c.id
      ) AS message_count
    FROM conversations c
    WHERE c.id = $1
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [id]);
  return result.rows[0] || null;
};

export const list_conversations_by_user = async (
  user_id,
  { is_archived = false, search_query = "", limit = 20, offset = 0 } = {},
  db_client = pool
) => {
  const conditions = ["c.user_id = $1"];
  const values = [user_id];
  let param_index = 2;

  if (typeof is_archived === "boolean") {
    conditions.push(`c.is_archived = $${param_index++}`);
    values.push(is_archived);
  }

  if (search_query && search_query.trim().length > 0) {
    const pattern = `%${search_query.trim()}%`;
    conditions.push(
      `(c.title ILIKE $${param_index} OR EXISTS (
        SELECT 1 FROM messages sm
        WHERE sm.conversation_id = c.id AND sm.content ILIKE $${param_index}
      ))`
    );
    values.push(pattern);
    param_index++;
  }

  const where_clause = conditions.join(" AND ");

  const count_sql = `
    SELECT COUNT(*)::int AS total
    FROM conversations c
    WHERE ${where_clause};
  `;
  const count_result = await db_client.query(count_sql, values);
  const total = count_result.rows[0]?.total || 0;

  const list_sql = `
    SELECT
      c.id,
      c.user_id,
      c.title,
      c.model,
      c.is_archived,
      c.last_message_at,
      c.created_at,
      c.updated_at,
      (
        SELECT COUNT(*)::int
        FROM messages m
        WHERE m.conversation_id = c.id
      ) AS message_count,
      (
        SELECT LEFT(m.content, 160)
        FROM messages m
        WHERE m.conversation_id = c.id
        ORDER BY m.created_at DESC, m.id DESC
        LIMIT 1
      ) AS last_message_preview
    FROM conversations c
    WHERE ${where_clause}
    ORDER BY c.last_message_at DESC, c.created_at DESC
    LIMIT $${param_index++}
    OFFSET $${param_index++};
  `;

  const list_result = await db_client.query(list_sql, [
    ...values,
    limit,
    offset,
  ]);

  return {
    conversations: list_result.rows,
    total,
  };
};

export const update_conversation = async (
  id,
  { title, is_archived },
  db_client = pool
) => {
  const fields = [];
  const values = [];
  let param_index = 1;

  if (title !== undefined) {
    fields.push(`title = $${param_index++}`);
    values.push(title);
  }

  if (is_archived !== undefined) {
    fields.push(`is_archived = $${param_index++}`);
    values.push(is_archived);
  }

  if (fields.length === 0) {
    return get_conversation_by_id(id, db_client);
  }

  values.push(id);

  const sql = `
    UPDATE conversations
    SET ${fields.join(", ")}
    WHERE id = $${param_index}
    RETURNING ${CONVERSATION_COLUMNS};
  `;

  const result = await db_client.query(sql, values);
  return result.rows[0] || null;
};

export const touch_conversation_timestamp = async (
  id,
  { title } = {},
  db_client = pool
) => {
  if (title !== undefined) {
    const sql = `
      UPDATE conversations
      SET last_message_at = CURRENT_TIMESTAMP,
          title = $1
      WHERE id = $2
      RETURNING ${CONVERSATION_COLUMNS};
    `;
    const result = await db_client.query(sql, [title, id]);
    return result.rows[0] || null;
  }

  const sql = `
    UPDATE conversations
    SET last_message_at = CURRENT_TIMESTAMP
    WHERE id = $1
    RETURNING ${CONVERSATION_COLUMNS};
  `;
  const result = await db_client.query(sql, [id]);
  return result.rows[0] || null;
};

export const delete_conversation = async (id, db_client = pool) => {
  const sql = `
    DELETE FROM conversations
    WHERE id = $1
    RETURNING id;
  `;

  const result = await db_client.query(sql, [id]);
  return result.rowCount > 0;
};
