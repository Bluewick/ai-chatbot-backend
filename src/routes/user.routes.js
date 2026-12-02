import express from "express";
import {
  change_my_password,
  get_my_profile,
  update_my_profile,
} from "../controllers/user.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";
import { validate_request } from "../middleware/validate.middleware.js";

const router = express.Router();

const normalize_profile_payload = (req, _res, next) => {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    if (req.body.full_name === undefined && req.body.fullName !== undefined) {
      req.body.full_name = req.body.fullName;
    }
  }
  next();
};

const normalize_password_payload = (req, _res, next) => {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    if (
      req.body.current_password === undefined &&
      req.body.currentPassword !== undefined
    ) {
      req.body.current_password = req.body.currentPassword;
    }
    if (
      req.body.new_password === undefined &&
      req.body.newPassword !== undefined
    ) {
      req.body.new_password = req.body.newPassword;
    }
  }
  next();
};

const update_profile_validation = validate_request({
  body: {
    full_name: {
      required: false,
      type: "string",
      min_length: 2,
      max_length: 120,
    },
    email: {
      required: false,
      type: "string",
      max_length: 255,
      format: "email",
    },
  },
});

const change_password_validation = validate_request({
  body: {
    current_password: {
      required: true,
      type: "string",
      trim: false,
      min_length: 1,
      max_length: 128,
    },
    new_password: {
      required: true,
      type: "string",
      trim: false,
      min_length: 8,
      max_length: 128,
    },
  },
});

router.use(authenticateUser);

router.get("/me", get_my_profile);
router.patch("/me", normalize_profile_payload, update_profile_validation, update_my_profile);
router.patch(
  "/me/password",
  normalize_password_payload,
  change_password_validation,
  change_my_password
);

export default router;
