import express from "express";
import cors from "cors";
import env_config from "./config/env.config.js";
import { check_db_health } from "./config/db.js";
import auth_routes from "./routes/auth.routes.js";
import {
  error_handler,
  not_found_handler,
} from "./middleware/error.middleware.js";
import { send_success } from "./utils/response.util.js";
import async_handler from "./utils/async_handler.util.js";

const app = express();

const cors_options = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    const is_allowed =
      env_config.cors.allowed_origins.includes(origin) ||
      env_config.cors.allowed_regex_patterns.some((pattern) =>
        pattern.test(origin)
      );

    if (is_allowed) {
      return callback(null, true);
    }

    return callback(
      new Error(`CORS policy error: Origin ${origin} not allowed`)
    );
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(cors_options));
app.use(express.json({ limit: "100kb" }));

app.get("/", (_req, res) => {
  return send_success(res, {
    message: "AI Chatbot Backend Server is running.",
    data: {
      environment: env_config.node_env,
    },
  });
});

app.get(
  "/api/health",
  async_handler(async (_req, res) => {
    const db_status = await check_db_health();
    return send_success(res, {
      message: "Service is healthy.",
      data: {
        uptime_seconds: Math.floor(process.uptime()),
        database: db_status,
      },
    });
  })
);

app.use("/api/auth", auth_routes);

app.use(not_found_handler);
app.use(error_handler);

const start_server = async () => {
  try {
    const db_info = await check_db_health();
    console.log(
      `PostgreSQL connected (${db_info.database} @ ${db_info.server_time})`
    );
  } catch (err) {
    console.error("Database connection check failed:", err.message);
  }

  app.listen(env_config.port, () => {
    console.log(
      `Server running on http://localhost:${env_config.port} [${env_config.node_env}]`
    );
  });
};

start_server();

export default app;
