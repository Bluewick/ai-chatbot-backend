import dotenv from "dotenv";

dotenv.config({ quiet: true });

const parse_port = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const parse_origins = (frontend_url) => {
  const defaults = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:5253",
  ];

  if (!frontend_url) {
    return defaults;
  }

  const configured = frontend_url
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([...configured, ...defaults]));
};

export const validate_env = () => {
  const node_env = process.env.NODE_ENV || "development";
  const missing_vars = [];

  if (!process.env.JWT_SECRET) {
    missing_vars.push("JWT_SECRET");
  }

  if (node_env === "production") {
    if (!process.env.DATABASE_URL) {
      missing_vars.push("DATABASE_URL");
    }
  } else {
    const dev_db_vars = ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME"];
    for (const key of dev_db_vars) {
      if (process.env[key] === undefined || process.env[key] === "") {
        missing_vars.push(key);
      }
    }
  }

  if (missing_vars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing_vars.join(", ")}`
    );
  }
};

validate_env();

export const env_config = Object.freeze({
  node_env: process.env.NODE_ENV || "development",
  is_production: (process.env.NODE_ENV || "development") === "production",
  port: parse_port(process.env.PORT, 5213),

  db: Object.freeze({
    connection_string: process.env.DATABASE_URL || "",
    host: process.env.DB_HOST || "localhost",
    port: parse_port(process.env.DB_PORT, 5432),
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "ai-chatbot-db",
    max_pool_size: parse_port(process.env.DB_POOL_MAX, 20),
    idle_timeout_ms: parse_port(process.env.DB_IDLE_TIMEOUT_MS, 30000),
    connection_timeout_ms: parse_port(process.env.DB_CONNECTION_TIMEOUT_MS, 5000),
  }),

  jwt: Object.freeze({
    secret: process.env.JWT_SECRET,
    expires_in: process.env.JWT_EXPIRES_IN || "7d",
  }),

  cors: Object.freeze({
    frontend_url: process.env.FRONTEND_URL || "http://localhost:5173",
    allowed_origins: parse_origins(process.env.FRONTEND_URL),
    allowed_regex_patterns: [/^https:\/\/.*\.vercel\.app$/],
  }),

  gemini: Object.freeze({
    api_key: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    max_context_messages: parse_port(process.env.GEMINI_MAX_CONTEXT_MESSAGES, 20),
  }),
});

export default env_config;
