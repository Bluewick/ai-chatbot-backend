const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const is_non_empty_string = (value) => {
  return typeof value === "string" && value.trim().length > 0;
};

export const is_valid_email = (value) => {
  return typeof value === "string" && EMAIL_REGEX.test(value.trim());
};

export const is_valid_uuid = (value) => {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
};

export const parse_pagination_query = (
  query = {},
  { default_limit = 20, max_limit = 100 } = {}
) => {
  const raw_page = query.page !== undefined ? Number.parseInt(query.page, 10) : 1;
  const raw_limit =
    query.limit !== undefined ? Number.parseInt(query.limit, 10) : default_limit;

  const page = Number.isNaN(raw_page) || raw_page < 1 ? 1 : raw_page;
  const limit =
    Number.isNaN(raw_limit) || raw_limit < 1
      ? default_limit
      : Math.min(raw_limit, max_limit);
  const offset = (page - 1) * limit;

  return { page, limit, offset };
};

/**
 * Validates an object against declarative field rules.
 * Supported rule keys:
 *  - required (boolean)
 *  - type ('string' | 'number' | 'boolean' | 'array' | 'object')
 *  - trim (boolean, default true for strings)
 *  - min_length (number)
 *  - max_length (number)
 *  - min (number)
 *  - max (number)
 *  - format ('email' | 'uuid')
 *  - enum (array of allowed values)
 *  - custom ((value, source) => string | null)
 */
export const validate_schema = (source = {}, schema = {}) => {
  const errors = [];
  const sanitized = {};
  const input = source && typeof source === "object" ? source : {};

  for (const [field, rules] of Object.entries(schema)) {
    let value = input[field];
    const is_missing =
      value === undefined ||
      value === null ||
      (typeof value === "string" && rules.trim !== false && value.trim() === "");

    if (is_missing) {
      if (rules.required) {
        errors.push({
          field,
          message: rules.required_message || `${field} is required.`,
        });
      } else if (rules.default !== undefined) {
        sanitized[field] = rules.default;
      }
      continue;
    }

    if (typeof value === "string" && rules.trim !== false) {
      value = value.trim();
    }

    if (rules.type) {
      const actual_type = Array.isArray(value) ? "array" : typeof value;
      if (actual_type !== rules.type) {
        errors.push({
          field,
          message: `${field} must be of type ${rules.type}.`,
        });
        continue;
      }
    }

    if (typeof value === "string") {
      if (rules.min_length !== undefined && value.length < rules.min_length) {
        errors.push({
          field,
          message: `${field} must be at least ${rules.min_length} characters long.`,
        });
        continue;
      }

      if (rules.max_length !== undefined && value.length > rules.max_length) {
        errors.push({
          field,
          message: `${field} must not exceed ${rules.max_length} characters.`,
        });
        continue;
      }

      if (rules.format === "email" && !is_valid_email(value)) {
        errors.push({
          field,
          message: `${field} must be a valid email address.`,
        });
        continue;
      }

      if (rules.format === "uuid" && !is_valid_uuid(value)) {
        errors.push({
          field,
          message: `${field} must be a valid UUID.`,
        });
        continue;
      }
    }

    if (typeof value === "number") {
      if (Number.isNaN(value)) {
        errors.push({
          field,
          message: `${field} must be a valid number.`,
        });
        continue;
      }

      if (rules.min !== undefined && value < rules.min) {
        errors.push({
          field,
          message: `${field} must be at least ${rules.min}.`,
        });
        continue;
      }

      if (rules.max !== undefined && value > rules.max) {
        errors.push({
          field,
          message: `${field} must be at most ${rules.max}.`,
        });
        continue;
      }
    }

    if (Array.isArray(rules.enum) && !rules.enum.includes(value)) {
      errors.push({
        field,
        message: `${field} must be one of: ${rules.enum.join(", ")}.`,
      });
      continue;
    }

    if (typeof rules.custom === "function") {
      const custom_error = rules.custom(value, input);
      if (custom_error) {
        errors.push({
          field,
          message: custom_error,
        });
        continue;
      }
    }

    sanitized[field] = value;
  }

  return {
    is_valid: errors.length === 0,
    errors,
    sanitized,
  };
};
