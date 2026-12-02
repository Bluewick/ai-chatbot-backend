import pool from "../config/db.js";

export const get_overview_metrics = async (db_client = pool) => {
  const sql = `
    SELECT
      (SELECT COUNT(*)::int FROM users) AS total_users,
      (SELECT COUNT(*)::int FROM users WHERE is_active = true) AS active_users,
      (SELECT COUNT(*)::int FROM users WHERE is_active = false) AS inactive_users,
      (SELECT COUNT(*)::int FROM users WHERE role = 'admin') AS admin_users,
      (
        SELECT COUNT(*)::int
        FROM users
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
      ) AS new_users_last_7d,

      (SELECT COUNT(*)::int FROM conversations) AS total_conversations,
      (
        SELECT COUNT(*)::int
        FROM conversations
        WHERE is_archived = true
      ) AS archived_conversations,
      (
        SELECT COUNT(*)::int
        FROM conversations
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
      ) AS new_conversations_last_7d,

      (SELECT COUNT(*)::int FROM messages) AS total_messages,
      (
        SELECT COUNT(*)::int
        FROM messages
        WHERE sender_role = 'user'
      ) AS user_messages,
      (
        SELECT COUNT(*)::int
        FROM messages
        WHERE sender_role = 'assistant'
      ) AS assistant_messages,
      (
        SELECT COALESCE(SUM(prompt_tokens), 0)::bigint
        FROM messages
      ) AS total_prompt_tokens,
      (
        SELECT COALESCE(SUM(completion_tokens), 0)::bigint
        FROM messages
      ) AS total_completion_tokens,
      (
        SELECT ROUND(AVG(latency_ms))::int
        FROM messages
        WHERE sender_role = 'assistant' AND latency_ms IS NOT NULL
      ) AS avg_latency_ms,

      (SELECT COUNT(*)::int FROM message_feedback) AS total_feedback,
      (
        SELECT COUNT(*)::int
        FROM message_feedback
        WHERE rating >= 1
      ) AS positive_feedback,
      (
        SELECT COUNT(*)::int
        FROM message_feedback
        WHERE rating = -1
      ) AS negative_feedback,
      (
        SELECT ROUND(AVG(rating)::numeric, 2)::float
        FROM message_feedback
        WHERE rating >= 1
      ) AS avg_positive_score;
  `;

  const result = await db_client.query(sql);
  const row = result.rows[0];

  const prompt_tokens = Number(row.total_prompt_tokens) || 0;
  const completion_tokens = Number(row.total_completion_tokens) || 0;
  const total_feedback = row.total_feedback || 0;
  const positive_feedback = row.positive_feedback || 0;

  return {
    users: {
      total: row.total_users,
      active: row.active_users,
      inactive: row.inactive_users,
      admins: row.admin_users,
      new_last_7d: row.new_users_last_7d,
    },
    conversations: {
      total: row.total_conversations,
      archived: row.archived_conversations,
      new_last_7d: row.new_conversations_last_7d,
    },
    messages: {
      total: row.total_messages,
      user_prompts: row.user_messages,
      ai_responses: row.assistant_messages,
      prompt_tokens,
      completion_tokens,
      total_tokens: prompt_tokens + completion_tokens,
      avg_latency_ms: row.avg_latency_ms ?? 0,
    },
    feedback: {
      total: total_feedback,
      positive: positive_feedback,
      negative: row.negative_feedback,
      positive_rate_percent:
        total_feedback > 0
          ? Number(((positive_feedback / total_feedback) * 100).toFixed(2))
          : null,
      avg_positive_score: row.avg_positive_score ?? null,
    },
  };
};

export const get_daily_usage_metrics = async (days = 7, db_client = pool) => {
  const safe_days = Math.max(1, Math.min(90, Number(days) || 7));

  const sql = `
    WITH day_series AS (
      SELECT generate_series(
        CURRENT_DATE - ($1::int - 1) * INTERVAL '1 day',
        CURRENT_DATE,
        INTERVAL '1 day'
      )::date AS bucket_date
    ),
    daily_messages AS (
      SELECT
        m.created_at::date AS bucket_date,
        COUNT(*)::int AS total_messages,
        COUNT(*) FILTER (WHERE m.sender_role = 'user')::int AS user_messages,
        COUNT(*) FILTER (WHERE m.sender_role = 'assistant')::int AS assistant_messages,
        COUNT(DISTINCT c.user_id)::int AS active_users,
        (
          COALESCE(SUM(m.prompt_tokens), 0) +
          COALESCE(SUM(m.completion_tokens), 0)
        )::bigint AS tokens_used,
        ROUND(
          AVG(m.latency_ms) FILTER (
            WHERE m.sender_role = 'assistant' AND m.latency_ms IS NOT NULL
          )
        )::int AS avg_latency_ms
      FROM messages m
      INNER JOIN conversations c ON c.id = m.conversation_id
      WHERE m.created_at >= CURRENT_DATE - ($1::int - 1) * INTERVAL '1 day'
      GROUP BY m.created_at::date
    ),
    daily_conversations AS (
      SELECT
        created_at::date AS bucket_date,
        COUNT(*)::int AS new_conversations
      FROM conversations
      WHERE created_at >= CURRENT_DATE - ($1::int - 1) * INTERVAL '1 day'
      GROUP BY created_at::date
    )
    SELECT
      TO_CHAR(ds.bucket_date, 'YYYY-MM-DD') AS date,
      COALESCE(dm.total_messages, 0) AS total_messages,
      COALESCE(dm.user_messages, 0) AS user_messages,
      COALESCE(dm.assistant_messages, 0) AS assistant_messages,
      COALESCE(dc.new_conversations, 0) AS new_conversations,
      COALESCE(dm.active_users, 0) AS active_users,
      COALESCE(dm.tokens_used, 0)::bigint AS tokens_used,
      dm.avg_latency_ms
    FROM day_series ds
    LEFT JOIN daily_messages dm ON dm.bucket_date = ds.bucket_date
    LEFT JOIN daily_conversations dc ON dc.bucket_date = ds.bucket_date
    ORDER BY ds.bucket_date ASC;
  `;

  const result = await db_client.query(sql, [safe_days]);
  return result.rows.map((row) => ({
    ...row,
    tokens_used: Number(row.tokens_used) || 0,
    avg_latency_ms: row.avg_latency_ms ?? null,
  }));
};

export const list_admin_users = async (
  { search_query = "", role = null, is_active = null, limit = 20, offset = 0 } = {},
  db_client = pool
) => {
  const conditions = [];
  const values = [];
  let param_index = 1;

  if (search_query && search_query.trim().length > 0) {
    const pattern = `%${search_query.trim()}%`;
    conditions.push(
      `(u.full_name ILIKE $${param_index} OR u.email ILIKE $${param_index})`
    );
    values.push(pattern);
    param_index++;
  }

  if (role) {
    conditions.push(`u.role = $${param_index++}`);
    values.push(role);
  }

  if (typeof is_active === "boolean") {
    conditions.push(`u.is_active = $${param_index++}`);
    values.push(is_active);
  }

  const where_clause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const count_sql = `
    SELECT COUNT(*)::int AS total
    FROM users u
    ${where_clause};
  `;
  const count_result = await db_client.query(count_sql, values);
  const total = count_result.rows[0]?.total || 0;

  const list_sql = `
    SELECT
      u.id,
      u.full_name,
      u.email,
      u.role,
      u.is_active,
      u.last_login_at,
      u.created_at,
      u.updated_at,
      (
        SELECT COUNT(*)::int
        FROM conversations c
        WHERE c.user_id = u.id
      ) AS conversation_count,
      (
        SELECT COUNT(*)::int
        FROM messages m
        INNER JOIN conversations c ON c.id = m.conversation_id
        WHERE c.user_id = u.id
      ) AS message_count
    FROM users u
    ${where_clause}
    ORDER BY u.created_at DESC
    LIMIT $${param_index++}
    OFFSET $${param_index++};
  `;

  const list_result = await db_client.query(list_sql, [
    ...values,
    limit,
    offset,
  ]);

  return {
    users: list_result.rows,
    total,
  };
};

export const update_admin_user_status = async (
  user_id,
  { is_active, role },
  db_client = pool
) => {
  const fields = [];
  const values = [];
  let param_index = 1;

  if (typeof is_active === "boolean") {
    fields.push(`is_active = $${param_index++}`);
    values.push(is_active);
  }

  if (role !== undefined) {
    fields.push(`role = $${param_index++}`);
    values.push(role);
  }

  values.push(user_id);

  const sql = `
    UPDATE users
    SET ${fields.join(", ")}
    WHERE id = $${param_index}
    RETURNING
      id,
      full_name,
      email,
      role,
      is_active,
      last_login_at,
      created_at,
      updated_at;
  `;

  const result = await db_client.query(sql, values);
  return result.rows[0] || null;
};

export const list_admin_feedback = async (
  { sentiment = null, rating = null, limit = 20, offset = 0 } = {},
  db_client = pool
) => {
  const conditions = [];
  const values = [];
  let param_index = 1;

  if (rating !== null && rating !== undefined) {
    conditions.push(`mf.rating = $${param_index++}`);
    values.push(rating);
  } else if (sentiment === "negative") {
    conditions.push(`mf.rating = -1`);
  } else if (sentiment === "positive") {
    conditions.push(`mf.rating >= 1`);
  }

  const where_clause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const count_sql = `
    SELECT COUNT(*)::int AS total
    FROM message_feedback mf
    ${where_clause};
  `;
  const count_result = await db_client.query(count_sql, values);
  const total = count_result.rows[0]?.total || 0;

  const list_sql = `
    SELECT
      mf.id,
      mf.rating,
      mf.comment,
      mf.created_at,
      mf.updated_at,
      json_build_object(
        'id', u.id,
        'full_name', u.full_name,
        'email', u.email
      ) AS user,
      json_build_object(
        'id', m.id,
        'conversation_id', m.conversation_id,
        'content', LEFT(m.content, 500),
        'latency_ms', m.latency_ms,
        'created_at', m.created_at
      ) AS assistant_message,
      json_build_object(
        'id', c.id,
        'title', c.title,
        'model', c.model
      ) AS conversation
    FROM message_feedback mf
    INNER JOIN users u ON u.id = mf.user_id
    INNER JOIN messages m ON m.id = mf.message_id
    INNER JOIN conversations c ON c.id = m.conversation_id
    ${where_clause}
    ORDER BY mf.created_at DESC
    LIMIT $${param_index++}
    OFFSET $${param_index++};
  `;

  const list_result = await db_client.query(list_sql, [
    ...values,
    limit,
    offset,
  ]);

  return {
    feedback: list_result.rows,
    total,
  };
};
