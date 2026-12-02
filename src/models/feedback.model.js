import pool from "../config/db.js";

const FEEDBACK_COLUMNS = `
  id,
  message_id,
  user_id,
  rating,
  comment,
  created_at,
  updated_at
`;

export const upsert_message_feedback = async (
  { message_id, user_id, rating, comment = null },
  db_client = pool
) => {
  const sql = `
    INSERT INTO message_feedback (message_id, user_id, rating, comment)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (message_id, user_id)
    DO UPDATE SET
      rating = EXCLUDED.rating,
      comment = EXCLUDED.comment
    RETURNING ${FEEDBACK_COLUMNS};
  `;

  const result = await db_client.query(sql, [
    message_id,
    user_id,
    rating,
    comment,
  ]);
  return result.rows[0];
};

export const get_feedback_by_message_and_user = async (
  message_id,
  user_id,
  db_client = pool
) => {
  const sql = `
    SELECT ${FEEDBACK_COLUMNS}
    FROM message_feedback
    WHERE message_id = $1 AND user_id = $2
    LIMIT 1;
  `;

  const result = await db_client.query(sql, [message_id, user_id]);
  return result.rows[0] || null;
};

export const delete_message_feedback = async (
  message_id,
  user_id,
  db_client = pool
) => {
  const sql = `
    DELETE FROM message_feedback
    WHERE message_id = $1 AND user_id = $2
    RETURNING id;
  `;

  const result = await db_client.query(sql, [message_id, user_id]);
  return result.rowCount > 0;
};
