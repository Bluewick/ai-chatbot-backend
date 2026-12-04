import pg from "pg";
import env_config from "./env.config.js";

const { Pool } = pg;

const shared_pool_options = {
  // options: "-c search_path=public",
  max: env_config.db.max_pool_size,
  idleTimeoutMillis: env_config.db.idle_timeout_ms,
  connectionTimeoutMillis: env_config.db.connection_timeout_ms,
};

const pool_options = env_config.is_production
  ? {
      ...shared_pool_options,
      connectionString: env_config.db.connection_string,
      ssl: { rejectUnauthorized: false },
    }
  : {
      ...shared_pool_options,
      host: env_config.db.host,
      port: env_config.db.port,
      user: env_config.db.user,
      password: env_config.db.password,
      database: env_config.db.database,
    };

const pool = new Pool(pool_options);

pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client:", err);
});

pool.on("connect", (client) => {
  client.query("SET search_path TO public");
  console.log(`Connected to PostgreSQL Database: ${client.database}`);
});

export const query = (text, params) => pool.query(text, params);

export const get_db_client = () => pool.connect();

export const with_transaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const check_db_health = async () => {
  const result = await pool.query(
    "SELECT NOW() AS server_time, current_database() AS database, current_schema() AS schema"
  );
  return result.rows[0];
};

export const close_db_pool = async () => {
  await pool.end();
};

export default pool;
