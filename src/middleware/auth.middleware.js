import { get_user_by_id } from "../models/user.model.js";
import { ERROR_CODES } from "../utils/api_error.util.js";
import { verify_token } from "../utils/jwt.util.js";
import { send_error } from "../utils/response.util.js";

export const authenticateUser = async (req, res, next) => {
  try {
    const auth_header = req.headers.authorization;

    if (!auth_header) {
      return send_error(res, {
        status_code: 401,
        code: ERROR_CODES.UNAUTHORIZED_ACCESS,
        message: "Authorization header missing.",
      });
    }

    if (!auth_header.startsWith("Bearer ")) {
      return send_error(res, {
        status_code: 401,
        code: ERROR_CODES.UNAUTHORIZED_ACCESS,
        message: "Invalid authorization format.",
      });
    }

    const token = auth_header.split(" ")[1];

    if (!token) {
      return send_error(res, {
        status_code: 401,
        code: ERROR_CODES.UNAUTHORIZED_ACCESS,
        message: "Token missing.",
      });
    }

    const decoded = verify_token(token);
    const user = await get_user_by_id(decoded.id);

    if (!user) {
      return send_error(res, {
        status_code: 401,
        code: ERROR_CODES.UNAUTHORIZED_ACCESS,
        message: "Authenticated user account no longer exists.",
      });
    }

    if (!user.is_active) {
      return send_error(res, {
        status_code: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Your account has been deactivated.",
      });
    }

    req.user = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
    };

    return next();
  } catch (_error) {
    return send_error(res, {
      status_code: 401,
      code: ERROR_CODES.UNAUTHORIZED_ACCESS,
      message: "Invalid or expired token.",
    });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return send_error(res, {
        status_code: 401,
        code: ERROR_CODES.UNAUTHORIZED_ACCESS,
        message: "Unauthorized.",
      });
    }

    if (!roles.includes(req.user.role)) {
      return send_error(res, {
        status_code: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Forbidden.",
      });
    }

    return next();
  };
};

export const authenticate_user = authenticateUser;
