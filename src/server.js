import http from "node:http";
import express from "express";
import cors from "cors";
import env_config from "./config/env.config.js";
import { check_db_health, close_db_pool } from "./config/db.js";
import api_routes from "./routes/index.routes.js";
import {
  error_handler,
  not_found_handler,
} from "./middleware/error.middleware.js";
import initialize_socket_server from "./sockets/index.socket.js";
import { send_success } from "./utils/response.util.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

const security_headers = (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  next();
};

export const cors_options = {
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

app.use(security_headers);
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

app.use("/api", api_routes);

app.use(not_found_handler);
app.use(error_handler);

export const http_server = http.createServer(app);
export const io = initialize_socket_server(http_server, cors_options);

let is_shutting_down = false;

export const graceful_shutdown = async (signal = "SIGTERM") => {
  if (is_shutting_down) {
    return;
  }
  is_shutting_down = true;

  console.log(`\n[${signal}] Initiating graceful shutdown...`);

  const force_exit_timer = setTimeout(() => {
    console.error("[Shutdown] Forced exit after timeout.");
    process.exit(1);
  }, 10_000);

  if (typeof force_exit_timer.unref === "function") {
    force_exit_timer.unref();
  }

  try {
    await new Promise((resolve) => io.close(resolve));
    if (http_server.listening) {
      await new Promise((resolve, reject) =>
        http_server.close((err) => (err ? reject(err) : resolve()))
      );
    }
    await close_db_pool();
    clearTimeout(force_exit_timer);
    console.log("[Shutdown] HTTP server, Socket.io, and PostgreSQL pool closed cleanly.");
  } catch (error) {
    console.error("[Shutdown Error]:", error);
    throw error;
  }
};

const start_server = async () => {
  try {
    const db_info = await check_db_health();
    console.log(
      `PostgreSQL connected (${db_info.database} @ ${db_info.server_time})`
    );
  } catch (err) {
    console.error("Database connection check failed:", err.message);
  }

  http_server.listen(env_config.port, () => {
    console.log(
      `Server & Socket.io running on http://localhost:${env_config.port} [${env_config.node_env}]`
    );
  });

  process.on("SIGINT", () => {
    graceful_shutdown("SIGINT")
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });

  process.on("SIGTERM", () => {
    graceful_shutdown("SIGTERM")
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  });
};

if (env_config.node_env !== "test") {
  start_server();
}

export default app;
