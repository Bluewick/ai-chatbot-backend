import pool from "../config/db.js";
import env_config from "../config/env.config.js";

const MESSAGE_COLUMNS = `
  id,
  conversation_id,
  sender_role,
  content,
  prompt_tokens,
  completion_tokens,
  latency_ms,
  created_at,
  updated_at
`;

export const create_message = async (
  {
    conversation_id,
    sender_role,
    content,
    prompt_tokens = null,
    completion_tokens = null,
    latency_ms = null,
  },
  db_client = pool
) => {
  const sql = `
    INSERT INTO messages (
      conversation_id,
      sender_role,
      content,
      prompt_tokens,
      completion_tokens,
      latency_ms
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING ${MESSAGE_COLUMNS};
  `;

  const values = [
    conversation_id,
    sender_role,
    content,
    prompt_tokens,
    completion_tokens,
    latency_ms,
  ];

  const result = await db_client.query(sql, values);
  return {
    ...result.rows[0],
    feedback: null,
  };
};

export const get_messages_by_conversation = async (
  conversation_id,
  { user_id = null, limit = 50, offset = 0 } = {},
  db_client = pool
) => {
  const count_result = await db_client.query(
    `SELECT COUNT(*)::int AS total FROM messages WHERE conversation_id = $1;`,
    [conversation_id]
  );
  const total = count_result.rows[0]?.total || 0;

  const list_sql = `
    SELECT
      m.id,
      m.conversation_id,
      m.sender_role,
      m.content,
      m.prompt_tokens,
      m.completion_tokens,
      m.latency_ms,
      m.created_at,
      m.updated_at,
      CASE
        WHEN mf.id IS NOT NULL THEN json_build_object(
          'id', mf.id,
          'rating', mf.rating,
          'comment', mf.comment,
          'updated_at', mf.updated_at
        )
        ELSE NULL
      END AS feedback
    FROM messages m
    LEFT JOIN message_feedback mf
      ON mf.message_id = m.id
      AND ($2::uuid IS NULL OR mf.user_id = $2::uuid)
    WHERE m.conversation_id = $1
    ORDER BY m.created_at ASC, m.id ASC
    LIMIT $3
    OFFSET $4;
  `;

  const list_result = await db_client.query(list_sql, [
    conversation_id,
    user_id,
    limit,
    offset,
  ]);

  return {
    messages: list_result.rows,
    total,
  };
};

export const get_recent_context_messages = async (
  conversation_id,
  limit = env_config.gemini.max_context_messages,
  db_client = pool
) => {
  const sql = `
    SELECT *
    FROM (
      SELECT ${MESSAGE_COLUMNS}
      FROM messages
      WHERE conversation_id = $1
      ORDER BY created_at DESC, id DESC
      LIMIT $2
    ) AS recent_messages
    ORDER BY created_at ASC, id ASC;
  `;

  const result = await db_client.query(sql, [conversation_id, limit]);
  return result.rows;
};

export const get_message_with_owner_by_id = async (
  message_id,
  db_client = pool
) => {
  const sql = `
    SELECT
      m.id,
      m.conversation_id,
      m.sender_role,
      m.content,
      m.prompt_tokens,
      m.completion_tokens,
      m.latency_ms,
      m.created_at,
      m.updated_at,
      c.user_id AS conversation_owner_id
    FROM messages m
    INNER JOIN conversations c ON c.id = m.conversation_id
    WHERE m.id = $1
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [message_id]);
  return result.rows[0] || null;
};

export const count_messages_in_conversation = async (
  conversation_id,
  db_client = pool
) => {
  const result = await db_client.query(
    `SELECT COUNT(*)::int AS total FROM messages WHERE conversation_id = $1;`,
    [conversation_id]
  );
  return result.rows[0]?.total || 0;
};
