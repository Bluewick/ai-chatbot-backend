import { ERROR_CODES } from "./api_error.util.js";

export const send_success = (
  res,
  {
    status_code = 200,
    message = "Resource processed successfully",
    data = null,
    meta,
  } = {}
) => {
  const payload = {
    success: true,
    message,
    data,
  };

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(status_code).json(payload);
};

export const send_error = (
  res,
  {
    status_code = 500,
    code = ERROR_CODES.INTERNAL_ERROR,
    message = "Internal server error.",
    details = [],
  } = {}
) => {
  return res.status(status_code).json({
    success: false,
    error: {
      code,
      message,
      details: Array.isArray(details) ? details : [details],
    },
  });
};

export const build_pagination_meta = ({ page = 1, limit = 20, total = 0 }) => {
  const safe_page = Math.max(1, Number(page) || 1);
  const safe_limit = Math.max(1, Number(limit) || 20);
  const safe_total = Math.max(0, Number(total) || 0);

  return {
    page: safe_page,
    limit: safe_limit,
    total: safe_total,
    total_pages: Math.max(1, Math.ceil(safe_total / safe_limit)),
  };
};
