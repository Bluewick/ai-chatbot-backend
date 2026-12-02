import env_config from "../config/env.config.js";
import ApiError, { ERROR_CODES } from "../utils/api_error.util.js";
import { send_error } from "../utils/response.util.js";

export const not_found_handler = (req, _res, next) => {
  next(
    ApiError.not_found(
      `Route ${req.method} ${req.originalUrl} does not exist.`
    )
  );
};

export const error_handler = (err, _req, res, _next) => {
  if (err instanceof ApiError) {
    return send_error(res, {
      status_code: err.status_code,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return send_error(res, {
      status_code: 400,
      code: ERROR_CODES.BAD_REQUEST,
      message: "Malformed JSON payload in request body.",
      details: [],
    });
  }

  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return send_error(res, {
      status_code: 401,
      code: ERROR_CODES.UNAUTHORIZED_ACCESS,
      message: "Invalid or expired token.",
      details: [],
    });
  }

  if (err.message && err.message.startsWith("CORS policy error:")) {
    return send_error(res, {
      status_code: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: err.message,
      details: [],
    });
  }

  // PostgreSQL error code mapping
  if (err.code) {
    if (err.code === "23505") {
      return send_error(res, {
        status_code: 409,
        code: ERROR_CODES.CONFLICT,
        message: "A record with the provided unique value already exists.",
        details: err.detail ? [{ detail: err.detail }] : [],
      });
    }

    if (err.code === "23503") {
      return send_error(res, {
        status_code: 400,
        code: ERROR_CODES.BAD_REQUEST,
        message: "Referenced related resource does not exist.",
        details: err.detail ? [{ detail: err.detail }] : [],
      });
    }

    if (err.code === "22P02" || err.code === "23502") {
      return send_error(res, {
        status_code: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid data format or missing required database field.",
        details: [],
      });
    }
  }

  console.error("[Unhandled Server Error]:", err);

  return send_error(res, {
    status_code: 500,
    code: ERROR_CODES.INTERNAL_ERROR,
    message: env_config.is_production
      ? "Internal server error."
      : err.message || "Internal server error.",
    details: [],
  });
};
