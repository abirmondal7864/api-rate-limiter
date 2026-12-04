const ipCounters = new Map();

const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 20;

const ipRateLimiter = (req, res, next) => {
  const ip = req.ip;
  const currentTime = Date.now();

  const record = ipCounters.get(ip);

  // First request from this IP
  if (!record) {
    ipCounters.set(ip, {
      count: 1,
      windowStart: currentTime,
    });

    return next();
  }

  // Reset counter if the window has expired
  if (currentTime - record.windowStart >= WINDOW_MS) {
    ipCounters.set(ip, {
      count: 1,
      windowStart: currentTime,
    });

    return next();
  }

  // Reject if the limit has already been reached
  if (record.count >= MAX_REQUESTS) {
    return res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.',
    });
  }

  // Allow request and increment counter
  record.count++;
  return next();
};

module.exports = ipRateLimiter;