const express = require('express');
const rateLimit = require('express-rate-limit');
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
} = require('../controllers/userController');
const { protect, extractTokenFromRequest } = require('../middleware/authMiddleware');
const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/env');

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

function optionalAttachUser(req, _res, next) {
  const { token } = extractTokenFromRequest(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      req.user = { _id: decoded.id };
    } catch (_err) {
      // Ignore invalid token on logout
    }
  }
  next();
}

router.get('/csrf', getCsrfToken);
router.get('/me', protect, getMe);
router.post('/', authRateLimiter, registerUser);
router.post('/login', authRateLimiter, loginUser);
router.post('/logout', optionalAttachUser, logoutUser);
router.post('/send-otp', otpRateLimiter, sendOtp);
router.post('/verify-otp', otpRateLimiter, verifyOtp);
router.post('/reset-password', authRateLimiter, resetPassword);
router.put('/change-password', protect, changePassword);
router.put('/profile', protect, updateUserProfile);
router.delete('/me', protect, deleteMyAccount);

module.exports = router;
