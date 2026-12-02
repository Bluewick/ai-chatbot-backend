export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: "VALIDATION_ERROR",
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED_ACCESS: "UNAUTHORIZED_ACCESS",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED",
  AI_PROVIDER_ERROR: "AI_PROVIDER_ERROR",
  DATABASE_ERROR: "DATABASE_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
});

export class ApiError extends Error {
  constructor(
    status_code,
    code = ERROR_CODES.INTERNAL_ERROR,
    message = "An unexpected error occurred.",
    details = []
  ) {
    super(message);
    this.name = "ApiError";
    this.status_code = status_code;
    this.code = code;
    this.details = Array.isArray(details) ? details : [details];
    this.is_operational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static bad_request(message = "Bad request.", details = []) {
    return new ApiError(400, ERROR_CODES.BAD_REQUEST, message, details);
  }

  static validation_error(message = "Request validation failed.", details = []) {
    return new ApiError(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }

  static unauthorized(message = "Invalid or expired token.", details = []) {
    return new ApiError(401, ERROR_CODES.UNAUTHORIZED_ACCESS, message, details);
  }

  static forbidden(message = "Forbidden.", details = []) {
    return new ApiError(403, ERROR_CODES.FORBIDDEN, message, details);
  }

  static not_found(message = "Requested resource not found.", details = []) {
    return new ApiError(404, ERROR_CODES.NOT_FOUND, message, details);
  }

  static conflict(message = "Resource conflict.", details = []) {
    return new ApiError(409, ERROR_CODES.CONFLICT, message, details);
  }

  static rate_limited(message = "Too many requests. Please try again later.", details = []) {
    return new ApiError(429, ERROR_CODES.RATE_LIMIT_EXCEEDED, message, details);
  }

  static ai_error(message = "Failed to generate AI response.", details = []) {
    return new ApiError(502, ERROR_CODES.AI_PROVIDER_ERROR, message, details);
  }

  static internal(message = "Internal server error.", details = []) {
    return new ApiError(500, ERROR_CODES.INTERNAL_ERROR, message, details);
  }
}

export default ApiError;
