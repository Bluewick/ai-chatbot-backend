import express from "express";
import {
  get_preferences,
  update_preferences,
} from "../controllers/preference.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";
import ApiError from "../utils/api_error.util.js";

const router = express.Router();

const normalize_preferences_payload = (req, _res, next) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return next(
      ApiError.validation_error("Request body must be a valid JSON object.", [
        {
          field: "body",
          location: "body",
          message: "Request body must be a valid JSON object.",
        },
      ])
    );
  }

  if (
    req.body.chatbot_name === undefined &&
    Object.prototype.hasOwnProperty.call(req.body, "chatbotName")
  ) {
    req.body.chatbot_name = req.body.chatbotName;
  }

  if (
    req.body.system_persona === undefined &&
    Object.prototype.hasOwnProperty.call(req.body, "systemPersona")
  ) {
    req.body.system_persona = req.body.systemPersona;
  }

  return next();
};

router.use(authenticateUser);

router.get("/", get_preferences);
router.patch("/", normalize_preferences_payload, update_preferences);
router.put("/", normalize_preferences_payload, update_preferences);

export default router;
