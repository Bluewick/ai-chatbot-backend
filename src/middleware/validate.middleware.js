import ApiError from "../utils/api_error.util.js";
import { is_valid_uuid, validate_schema } from "../utils/validator.util.js";

export const validate_request = ({ body, params, query } = {}) => {
  return (req, _res, next) => {
    const all_errors = [];
    req.validated = req.validated || {};

    if (params) {
      const result = validate_schema(req.params, params);
      if (!result.is_valid) {
        all_errors.push(
          ...result.errors.map((err) => ({ ...err, location: "params" }))
        );
      } else {
        req.validated.params = result.sanitized;
        Object.assign(req.params, result.sanitized);
      }
    }

    if (query) {
      const result = validate_schema(req.query, query);
      if (!result.is_valid) {
        all_errors.push(
          ...result.errors.map((err) => ({ ...err, location: "query" }))
        );
      } else {
        req.validated.query = result.sanitized;
      }
    }

    if (body) {
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        all_errors.push({
          field: "body",
          location: "body",
          message: "Request body must be a valid JSON object.",
        });
      } else {
        const result = validate_schema(req.body, body);
        if (!result.is_valid) {
          all_errors.push(
            ...result.errors.map((err) => ({ ...err, location: "body" }))
          );
        } else {
          req.validated.body = result.sanitized;
          req.body = { ...req.body, ...result.sanitized };
        }
      }
    }

    if (all_errors.length > 0) {
      return next(
        ApiError.validation_error("Request validation failed.", all_errors)
      );
    }

    return next();
  };
};

export const validate_uuid_param = (param_name = "id") => {
  return (req, _res, next) => {
    const value = req.params?.[param_name];

    if (!is_valid_uuid(value)) {
      return next(
        ApiError.validation_error(`Invalid ${param_name} parameter.`, [
          {
            field: param_name,
            location: "params",
            message: `${param_name} must be a valid UUID.`,
          },
        ])
      );
    }

    return next();
  };
};

export default validate_request;
