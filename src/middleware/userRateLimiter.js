const userCounters = new Map();

const WINDOW_MS = 60 * 1000; // 1 minute

const ROLE_LIMITS = {
  Normal: 5,
  Premium: 10,
  Admin: Infinity,
};

/**
 * Per-user rate limiter keyed by authenticated user ID using an in-memory Map.
 * Must be mounted after authMiddleware.protect so req.user is populated.
 */
const userRateLimiter = (req, res, next) => {
  const role = req.user?.role || 'Normal';
  const maxRequests = ROLE_LIMITS[role] ?? ROLE_LIMITS.Normal;

  // Admin users have unlimited user-based requests
  if (maxRequests === Infinity) {
    return next();
  }

  const userId = req.user._id.toString();
  const currentTime = Date.now();
  const record = userCounters.get(userId);

  // First request from this user
  if (!record) {
    userCounters.set(userId, {
      count: 1,
      windowStart: currentTime,
    });

    return next();
  }

  // Reset counter if the window has expired
  if (currentTime - record.windowStart >= WINDOW_MS) {
    userCounters.set(userId, {
      count: 1,
      windowStart: currentTime,
    });

    return next();
  }

  // Reject if the limit has already been reached
  if (record.count >= maxRequests) {
    return res.status(429).json({
      success: false,
      message: 'User rate limit exceeded. Please try again later.',
    });
  }

  // Allow request and increment counter
  record.count++;
  return next();
};

module.exports = userRateLimiter;
