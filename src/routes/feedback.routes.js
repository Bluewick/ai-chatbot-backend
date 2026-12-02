import express from "express";
import {
  delete_feedback,
  get_feedback,
  submit_feedback,
} from "../controllers/feedback.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";
import { validate_uuid_param } from "../middleware/validate.middleware.js";
import ApiError from "../utils/api_error.util.js";

const router = express.Router();

const ensure_json_body = (req, _res, next) => {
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
  return next();
};

router.use(authenticateUser);

router.post("/", ensure_json_body, submit_feedback);
router.get("/:messageId", validate_uuid_param("messageId"), get_feedback);
router.put(
  "/:messageId",
  validate_uuid_param("messageId"),
  ensure_json_body,
  submit_feedback
);
router.delete(
  "/:messageId",
  validate_uuid_param("messageId"),
  delete_feedback
);

export default router;
