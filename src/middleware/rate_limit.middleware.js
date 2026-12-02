import ApiError from "../utils/api_error.util.js";

const buckets = new Map();

const CLEANUP_INTERVAL_MS = 60_000;
const cleanup_timer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets.entries()) {
    if (entry.reset_at <= now) {
      buckets.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);

if (typeof cleanup_timer.unref === "function") {
  cleanup_timer.unref();
}

export const consume_rate_limit_bucket = (
  bucket_key,
  { window_ms = 60_000, max_requests = 30 } = {}
) => {
  const now = Date.now();
  let entry = buckets.get(bucket_key);

  if (!entry || entry.reset_at <= now) {
    entry = {
      count: 0,
      reset_at: now + window_ms,
    };
    buckets.set(bucket_key, entry);
  }

  entry.count += 1;

  const remaining = Math.max(0, max_requests - entry.count);
  const retry_after_seconds = Math.max(
    1,
    Math.ceil((entry.reset_at - now) / 1000)
  );

  return {
    allowed: entry.count <= max_requests,
    limit: max_requests,
    remaining,
    reset_at: entry.reset_at,
    retry_after_seconds,
  };
};

export const reset_rate_limit_buckets = () => {
  buckets.clear();
};

export const create_rate_limiter = ({
  window_ms = 60_000,
  max_requests = 60,
  key_prefix = "global",
  key_generator,
  message = "Too many requests. Please try again later.",
} = {}) => {
  return (req, res, next) => {
    const identifier =
      typeof key_generator === "function"
        ? key_generator(req)
        : req.user?.id || req.ip || "anonymous";

    const bucket_key = `${key_prefix}:${identifier}`;
    const status = consume_rate_limit_bucket(bucket_key, {
      window_ms,
      max_requests,
    });

    res.setHeader("RateLimit-Limit", String(status.limit));
    res.setHeader("RateLimit-Remaining", String(status.remaining));
    res.setHeader("RateLimit-Reset", String(status.retry_after_seconds));

    if (!status.allowed) {
      res.setHeader("Retry-After", String(status.retry_after_seconds));
      return next(
        ApiError.rate_limited(message, [
          {
            retry_after_seconds: status.retry_after_seconds,
          },
        ])
      );
    }

    return next();
  };
};

export const auth_rate_limiter = create_rate_limiter({
  window_ms: 15 * 60 * 1000,
  max_requests: 25,
  key_prefix: "auth",
  key_generator: (req) => req.ip || "unknown-ip",
  message:
    "Too many authentication attempts from this IP. Please try again later.",
});

export const ai_message_rate_limiter = create_rate_limiter({
  window_ms: 60 * 1000,
  max_requests: 30,
  key_prefix: "ai_chat",
  key_generator: (req) => req.user?.id || req.ip || "unknown-user",
  message: "AI message rate limit reached. Please wait a moment before sending more prompts.",
});

export default create_rate_limiter;
