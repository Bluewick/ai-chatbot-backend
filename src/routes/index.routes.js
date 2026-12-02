import express from "express";
import { check_db_health } from "../config/db.js";
import env_config from "../config/env.config.js";
import { get_io } from "../sockets/index.socket.js";
import async_handler from "../utils/async_handler.util.js";
import { send_success } from "../utils/response.util.js";
import auth_routes from "./auth.routes.js";
import user_routes from "./user.routes.js";
import preference_routes from "./preference.routes.js";
import conversation_routes from "./conversation.routes.js";
import feedback_routes from "./feedback.routes.js";
import admin_routes from "./admin.routes.js";
import {
  delete_feedback,
  get_feedback,
  submit_feedback,
} from "../controllers/feedback.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";
import { validate_uuid_param } from "../middleware/validate.middleware.js";

const router = express.Router();

router.get(
  "/health",
  async_handler(async (_req, res) => {
    const db_status = await check_db_health();
    const io = get_io();

    return send_success(res, {
      message: "Service is healthy.",
      data: {
        status: "ok",
        environment: env_config.node_env,
        uptime_seconds: Math.floor(process.uptime()),
        websocket_clients: io?.engine?.clientsCount ?? 0,
        database: db_status,
      },
    });
  })
);

router.use("/auth", auth_routes);
router.use("/users", user_routes);
router.use("/preferences", preference_routes);
router.use("/conversations", conversation_routes);
router.use("/feedback", feedback_routes);
router.use("/admin", admin_routes);

router.get(
  "/messages/:messageId/feedback",
  authenticateUser,
  validate_uuid_param("messageId"),
  get_feedback
);
router.put(
  "/messages/:messageId/feedback",
  authenticateUser,
  validate_uuid_param("messageId"),
  submit_feedback
);
router.post(
  "/messages/:messageId/feedback",
  authenticateUser,
  validate_uuid_param("messageId"),
  submit_feedback
);
router.delete(
  "/messages/:messageId/feedback",
  authenticateUser,
  validate_uuid_param("messageId"),
  delete_feedback
);

export default router;
