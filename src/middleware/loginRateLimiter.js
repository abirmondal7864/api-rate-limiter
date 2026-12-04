const loginAttempts = new Map();

const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_MS = 60 * 1000;

const getLoginKey = (req) => {
    const ip = req.ip;
    const email = (req.body?.email || '').trim().toLowerCase();

    return `${ip}:${email}`;
};

// Check whether this IP + email combination is blocked
const loginRateLimiter = (req, res, next) => {
    const key = getLoginKey(req);
    const record = loginAttempts.get(key);

    if (!record) {
        return next();
    }

    // Check whether the lockout is still active
    if (record.blockedUntil && Date.now() < record.blockedUntil) {
        return res.status(429).json({
            success: false,
            error: 'Too many failed login attempts. Try again after 1 minute.',
        });
    }

    // Clear the record after lockout expires
    if (record.blockedUntil && Date.now() >= record.blockedUntil) {
        loginAttempts.delete(key);
    }

    return next();
};

// Record an unsuccessful login
const recordFailedLogin = (req) => {
    const key = getLoginKey(req);
    const record = loginAttempts.get(key);

    if (!record) {
        loginAttempts.set(key, { count: 1 });
        return;
    }

    record.count++;

    // Start the 1-minute lockout after the sixth failed attempt
    if (record.count >= MAX_FAILED_ATTEMPTS) {
        record.blockedUntil = Date.now() + LOCKOUT_MS;
    }
};

// Clear attempts after successful login
const clearLoginAttempts = (req) => {
    loginAttempts.delete(getLoginKey(req));
};

module.exports = {
    loginRateLimiter,
    recordFailedLogin,
    clearLoginAttempts,
};
