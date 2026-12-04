const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const userRateLimiter = require('../middleware/userRateLimiter');

const router = express.Router();

// All routes here require authentication and are subject to per-user rate limiting
router.use(protect, userRateLimiter);

/**
 * GET /api/v1/data
 * Sample rate-limited resource endpoint.
 */
router.get('/data', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Protected data retrieved successfully.',
    user: {
      id: req.user._id,
      email: req.user.email,
      role: req.user.role,
    },
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/v1/action
 * Sample rate-limited write endpoint.
 */
router.post('/action', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Action processed within your user rate limit.',
    payload: req.body || {},
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
