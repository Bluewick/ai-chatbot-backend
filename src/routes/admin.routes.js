import express from "express";
import {
  get_admin_feedback,
  get_admin_users,
  get_analytics_overview,
  get_analytics_usage,
  patch_admin_user_status,
} from "../controllers/admin.controller.js";
import { authenticateUser, authorize } from "../middleware/auth.middleware.js";
import {
  validate_request,
  validate_uuid_param,
} from "../middleware/validate.middleware.js";

const router = express.Router();

const normalize_user_status_payload = (req, _res, next) => {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    if (req.body.is_active === undefined && req.body.isActive !== undefined) {
      req.body.is_active = req.body.isActive;
    }
    if (typeof req.body.role === "string") {
      req.body.role = req.body.role.trim().toLowerCase();
    }
  }
  next();
};

const update_user_status_validation = validate_request({
  body: {
    is_active: {
      required: false,
      type: "boolean",
    },
    role: {
      required: false,
      type: "string",
      enum: ["user", "admin"],
    },
  },
});

router.use(authenticateUser, authorize("admin"));

router.get("/analytics/overview", get_analytics_overview);
router.get("/analytics/usage", get_analytics_usage);
router.get("/users", get_admin_users);
router.patch(
  "/users/:id/status",
  validate_uuid_param("id"),
  normalize_user_status_payload,
  update_user_status_validation,
  patch_admin_user_status
);
router.get("/feedback", get_admin_feedback);

export default router;
