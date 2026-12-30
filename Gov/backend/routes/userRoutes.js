const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const {
  getCsrfToken,
  getMe,
  registerUser,
  loginUser,
  logoutUser,
  sendOtp,
  verifyOtp,
  resetPassword,
  changePassword,
  updateUserProfile,
  deleteMyAccount,
  exportMyData,
  setupMfa,
  enableMfa,
  disableMfa,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again later.' },
});

const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many OTP requests. Please try again later.' },
});

router.get('/csrf', getCsrfToken);
router.get('/me', protect, getMe);
router.post('/', authRateLimiter, registerUser);
router.post('/login', authRateLimiter, loginUser);
router.post('/logout', logoutUser);
router.post('/send-otp', otpRateLimiter, sendOtp);
router.post('/verify-otp', otpRateLimiter, verifyOtp);
router.post('/reset-password', authRateLimiter, resetPassword);
router.put('/change-password', authRateLimiter, protect, changePassword);
router.post('/mfa/setup', authRateLimiter, protect, setupMfa);
router.post('/mfa/enable', authRateLimiter, protect, enableMfa);
router.post('/mfa/disable', authRateLimiter, protect, disableMfa);
router.get('/me/export', protect, exportMyData);
router.put('/profile', authRateLimiter, protect, updateUserProfile);
router.delete('/me', authRateLimiter, protect, deleteMyAccount);

module.exports = router;
