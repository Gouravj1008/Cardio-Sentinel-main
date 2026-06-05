// backend/routes/authRoutes.js
const express = require('express');
const rateLimit = require('express-rate-limit');
const {
	register,
	login,
	getMe,
	googleLogin,
	resolveGoogleRole,
	requestForgotPasswordOtp,
	resetPasswordWithOtp
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Stricter rate limit for login attempts (prevent brute force)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true, // Successful logins don't count against limit
  message: 'Too many login attempts, please try again later'
});

// Stricter rate limit for registration
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour window
  max: 5,
  message: 'Too many registration attempts, please try again later'
});

router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);
router.post('/google', googleLogin);
router.post('/google-email', resolveGoogleRole);
router.post('/forgot-password/request-otp', requestForgotPasswordOtp);
router.post('/forgot-password/reset', resetPasswordWithOtp);
router.get('/me', protect, getMe);

module.exports = router;
