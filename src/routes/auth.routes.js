import express from "express";
import {
  get_current_session,
  login_user,
  register_user,
} from "../controllers/auth.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";
import { auth_rate_limiter } from "../middleware/rate_limit.middleware.js";
import { validate_request } from "../middleware/validate.middleware.js";

const router = express.Router();

const normalize_register_payload = (req, _res, next) => {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    if (req.body.full_name === undefined && req.body.fullName !== undefined) {
      req.body.full_name = req.body.fullName;
    }
  }
  next();
};

const register_validation = validate_request({
  body: {
    full_name: {
      required: true,
      type: "string",
      min_length: 2,
      max_length: 120,
    },
    email: {
      required: true,
      type: "string",
      max_length: 255,
      format: "email",
    },
    password: {
      required: true,
      type: "string",
      trim: false,
      min_length: 8,
      max_length: 128,
    },
  },
});

const login_validation = validate_request({
  body: {
    email: {
      required: true,
      type: "string",
      max_length: 255,
      format: "email",
    },
    password: {
      required: true,
      type: "string",
      trim: false,
      min_length: 1,
      max_length: 128,
    },
  },
});

router.post(
  "/register",
  auth_rate_limiter,
  normalize_register_payload,
  register_validation,
  register_user
);
router.post(
  "/signup",
  auth_rate_limiter,
  normalize_register_payload,
  register_validation,
  register_user
);
router.post("/login", auth_rate_limiter, login_validation, login_user);

router.get("/me", authenticateUser, get_current_session);
router.get("/profile", authenticateUser, get_current_session);

export default router;
