import express from "express";
import {
  create_new_conversation,
  get_conversation,
  list_conversation_messages,
  list_conversations,
  remove_conversation,
  update_conversation_details,
} from "../controllers/conversation.controller.js";
import { send_conversation_message } from "../controllers/message.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";
import { ai_message_rate_limiter } from "../middleware/rate_limit.middleware.js";
import {
  validate_request,
  validate_uuid_param,
} from "../middleware/validate.middleware.js";

const router = express.Router();

const ensure_optional_body_object = (req, _res, next) => {
  if (req.body === undefined) {
    req.body = {};
  }
  next();
};

const normalize_update_payload = (req, _res, next) => {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    if (
      req.body.is_archived === undefined &&
      req.body.isArchived !== undefined
    ) {
      req.body.is_archived = req.body.isArchived;
    }
  }
  next();
};

const create_conversation_validation = validate_request({
  body: {
    title: {
      required: false,
      type: "string",
      min_length: 1,
      max_length: 200,
    },
    model: {
      required: false,
      type: "string",
      min_length: 1,
      max_length: 100,
    },
  },
});

const update_conversation_validation = validate_request({
  body: {
    title: {
      required: false,
      type: "string",
      min_length: 1,
      max_length: 200,
    },
    is_archived: {
      required: false,
      type: "boolean",
    },
  },
});

const normalize_message_payload = (req, _res, next) => {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
    if (req.body.content === undefined) {
      req.body.content = req.body.prompt ?? req.body.message;
    }
  }
  next();
};

const send_message_validation = validate_request({
  body: {
    content: {
      required: true,
      type: "string",
      min_length: 1,
      max_length: 16000,
    },
  },
});

router.use(authenticateUser);

router.post(
  "/",
  ensure_optional_body_object,
  create_conversation_validation,
  create_new_conversation
);

router.get("/", list_conversations);
router.get("/:id", validate_uuid_param("id"), get_conversation);
router.get(
  "/:id/messages",
  validate_uuid_param("id"),
  list_conversation_messages
);
router.post(
  "/:id/messages",
  ai_message_rate_limiter,
  validate_uuid_param("id"),
  normalize_message_payload,
  send_message_validation,
  send_conversation_message
);
router.patch(
  "/:id",
  validate_uuid_param("id"),
  normalize_update_payload,
  update_conversation_validation,
  update_conversation_details
);
router.delete("/:id", validate_uuid_param("id"), remove_conversation);

export default router;
