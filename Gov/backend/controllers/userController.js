const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const twilio = require('twilio');
const User = require('../models/User');
const Counter = require('../models/Counter');
const OtpVerification = require('../models/OtpVerification');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const {
  normalizeAadhaar,
  normalizeMobile,
  maskAadhaar,
  hashAadhaar,
  generateNumericOtp,
  sha256Hex,
  generateOpaqueToken,
  timingSafeEqualHex,
  validatePasswordStrength,
} = require('../utils/crypto');
const {
  signUserToken,
  setAuthCookies,
  clearAuthCookies,
} = require('../middleware/authMiddleware');
const { safeUnlink, UPLOADS_DIR } = require('../middleware/uploadMiddleware');
const path = require('path');
const logger = require('../utils/logger');

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const LOGIN_MAX_FAILURES = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

function getTwilioClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;

  if (!sid || !token || sid === 'your_twilio_sid' || !process.env.TWILIO_PHONE_NUMBER) {
    throw new Error('SMS service is not configured');
  }

  return twilio(sid, token);
}

function serializeUser(user) {
  const last4 =
    user.adharLast4 ||
    (user.adharNumber ? String(user.adharNumber).slice(-4) : null);
  return {
    _id: user._id,
    name: user.name,
    citizenId: user.citizenId || null,
    adharLast4: last4 || 'xxxx',
    adharMasked: maskAadhaar(last4),
    mobileNumber: user.mobileNumber,
    userType: user.userType,
    department: user.department || 'None',
    permissions: user.permissions || { canRead: true, canWrite: true, canDelete: false },
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

function getAuditMeta(req) {
  return {
    ipAddress: req.ip || null,
    requestId: req.requestId || null,
  };
}

// @desc    Issue CSRF cookie for SPAs before first mutation
// @route   GET /api/users/csrf
// @access  Public
const getCsrfToken = (req, res) => {
  const token = setAuthCookiesOnlyCsrf(res, req);
  res.json({ csrfToken: token });
};

function setAuthCookiesOnlyCsrf(res, req) {
  const { generateOpaqueToken } = require('../utils/crypto');
  const { isProduction } = require('../config/env');
  const existing = req.cookies?.['XSRF-TOKEN'];
  const csrfToken = existing || generateOpaqueToken(24);
  res.cookie('XSRF-TOKEN', csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProduction() || process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 60 * 60 * 1000,
  });
  return csrfToken;
}

// @desc    Get current authenticated user profile
// @route   GET /api/users/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  setAuthCookiesOnlyCsrf(res, req);
  res.json(serializeUser(req.user));
});

// @desc    Send SMS OTP for registration, password reset, or mobile update
// @route   POST /api/users/send-otp
// @access  Public
const sendOtp = asyncHandler(async (req, res) => {
  const mobileNumber = normalizeMobile(req.body?.mobileNumber);
  const purpose = ['register', 'reset_password', 'profile_phone'].includes(req.body?.purpose)
    ? req.body.purpose
    : 'register';

  if (!mobileNumber) {
    res.status(400);
    throw new Error('Mobile Number must be exactly 10 digits');
  }

  const existingRecord = await OtpVerification.findOne({ mobileNumber, purpose });
  if (existingRecord && existingRecord.lastSentAt) {
    const elapsed = Date.now() - existingRecord.lastSentAt.getTime();
    if (elapsed < OTP_COOLDOWN_MS) {
      res.status(429);
      throw new Error('Please wait before requesting another verification code');
    }
  }

  // For password resets, avoid leaking whether the mobile number is registered
  if (purpose === 'reset_password') {
    const userExists = await User.exists({ mobileNumber });
    if (!userExists) {
      res.status(200).json({ message: 'If this mobile number is registered, a verification code has been sent.' });
      return;
    }
  }

  const otp = generateNumericOtp();
  const otpHash = sha256Hex(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  try {
    const client = getTwilioClient();
    await client.messages.create({
      body: `Your CiviSmart verification code is ${otp}. Valid for 10 minutes. Do not share this code.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: `+91${mobileNumber}`,
    });

    await OtpVerification.findOneAndUpdate(
      { mobileNumber, purpose },
      {
        mobileNumber,
        purpose,
        otpHash,
        attempts: 0,
        maxAttempts: 5,
        verifiedTokenHash: null,
        lastSentAt: new Date(),
        expiresAt,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    logger.info('OTP dispatched via SMS', { requestId: req.requestId, purpose });
    res.status(200).json({ message: 'Verification code sent successfully' });
  } catch (error) {
    logger.error('Failed to send OTP SMS', { requestId: req.requestId, error: error.message });
    res.status(503);
    throw new Error('Unable to deliver SMS verification code right now. Please try again later.');
  }
});

// @desc    Verify OTP and issue a short-lived verification proof token
// @route   POST /api/users/verify-otp
// @access  Public
const verifyOtp = asyncHandler(async (req, res) => {
  const mobileNumber = normalizeMobile(req.body?.mobileNumber);
  const otp = req.body?.otp ? String(req.body.otp).trim() : '';
  const purpose = ['register', 'reset_password', 'profile_phone'].includes(req.body?.purpose)
    ? req.body.purpose
    : 'register';

  if (!mobileNumber || !/^[0-9]{6}$/.test(otp)) {
    res.status(400);
    throw new Error('Valid 10-digit mobile number and 6-digit OTP are required');
  }

  const record = await OtpVerification.findOne({ mobileNumber, purpose });
  if (!record || !record.otpHash) {
    res.status(400);
    throw new Error('Verification code expired or not requested. Please request a new code.');
  }

  if (Date.now() > record.expiresAt.getTime()) {
    await OtpVerification.deleteOne({ _id: record._id });
    res.status(400);
    throw new Error('Verification code expired. Please request a new code.');
  }

  if (record.attempts >= record.maxAttempts) {
    await OtpVerification.deleteOne({ _id: record._id });
    res.status(429);
    throw new Error('Too many incorrect OTP attempts. Please request a new code.');
  }

  const candidateHash = sha256Hex(otp);
  if (!timingSafeEqualHex(candidateHash, record.otpHash)) {
    record.attempts += 1;
    await record.save();
    res.status(400);
    throw new Error('Incorrect OTP. Please try again.');
  }

  const verificationToken = generateOpaqueToken(24);
  record.otpHash = null;
  record.verifiedTokenHash = sha256Hex(verificationToken);
  record.expiresAt = new Date(Date.now() + OTP_TTL_MS);
  await record.save();

  res.status(200).json({
    message: 'OTP verified successfully',
    verificationToken,
  });
});

// @desc    Register a verified citizen account
// @route   POST /api/users
// @access  Public
const registerUser = asyncHandler(async (req, res) => {
  const name = req.body?.name ? String(req.body.name).trim() : '';
  const adharNumber = normalizeAadhaar(req.body?.adharNumber);
  const mobileNumber = normalizeMobile(req.body?.mobileNumber);
  const password = req.body?.password;
  const verificationToken = req.body?.verificationToken ? String(req.body.verificationToken).trim() : '';

  if (!name || !adharNumber || !mobileNumber || !password || !verificationToken) {
    res.status(400);
    throw new Error('Name, 12-digit Aadhaar, 10-digit mobile, verified OTP token, and password are required');
  }

  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    res.status(400);
    throw new Error(strength.message);
  }

  // Server-side enforcement that OTP verification actually succeeded for this mobile number
  const otpRecord = await OtpVerification.findOne({ mobileNumber, purpose: 'register' });
  if (
    !otpRecord ||
    !otpRecord.verifiedTokenHash ||
    Date.now() > otpRecord.expiresAt.getTime() ||
    !timingSafeEqualHex(sha256Hex(verificationToken), otpRecord.verifiedTokenHash)
  ) {
    res.status(403);
    throw new Error('Mobile OTP verification is required before registration');
  }

  const adharHash = hashAadhaar(adharNumber);
  const existingUser = await User.findOne({
    $or: [{ adharHash }, { adharNumber }, { mobileNumber }],
  });

  if (existingUser) {
    res.status(409);
    throw new Error('An account with these credentials already exists');
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(password, salt);

  const year = new Date().getFullYear();
  const seq = await Counter.nextSequence(`citizen_${year}`);
  const citizenId = `CIT-${year}-${String(seq).padStart(4, '0')}`;

  const user = await User.create({
    name,
    adharHash,
    adharLast4: adharNumber.slice(-4),
    citizenId,
    mobileNumber,
    password: hashedPassword,
    userType: 'citizen',
  });

  await OtpVerification.deleteOne({ _id: otpRecord._id });

  const token = signUserToken(user);
  setAuthCookies(res, token);

  await AuditLog.record({
    actorId: user._id,
    actorRole: 'citizen',
    action: 'USER_REGISTERED',
    targetType: 'User',
    targetId: user._id.toString(),
    ...getAuditMeta(req),
  });

  res.status(201).json(serializeUser(user));
});

// @desc    Authenticate user and set HttpOnly session cookie
// @route   POST /api/users/login
// @access  Public
const loginUser = asyncHandler(async (req, res) => {
  const identifier = req.body?.adharNumber ? String(req.body.adharNumber).trim() : '';
  const password = req.body?.password;

  if (!identifier || typeof password !== 'string' || !password) {
    res.status(400);
    throw new Error('Credentials are required');
  }

  const normalizedDigits = normalizeAadhaar(identifier);
  let query;
  if (normalizedDigits) {
    const adharHash = hashAadhaar(normalizedDigits);
    query = { $or: [{ adharHash }, { adharNumber: normalizedDigits }] };
  } else {
    query = { citizenId: identifier };
  }

  const user = await User.findOne(query).select('+adharNumber');
  if (!user) {
    res.status(401);
    throw new Error('Invalid credentials');
  }

  if (user.isSuspended) {
    res.status(403);
    throw new Error('Account is suspended. Contact your administrator.');
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    res.status(429);
    throw new Error('Account temporarily locked due to repeated failed sign-in attempts. Try again later.');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= LOGIN_MAX_FAILURES) {
      user.lockUntil = new Date(Date.now() + LOGIN_LOCK_MS);
    }
    await user.save();

    await AuditLog.record({
      actorId: user._id,
      actorRole: user.userType,
      action: 'LOGIN_FAILED',
      targetType: 'User',
      targetId: user._id.toString(),
      ...getAuditMeta(req),
    });

    res.status(401);
    throw new Error('Invalid credentials');
  }

  // Opportunistically migrate legacy plaintext Aadhaar records to keyed HMAC + last4
  let dirty = false;
  if (user.failedLoginAttempts > 0 || user.lockUntil) {
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    dirty = true;
  }
  if (normalizedDigits && (!user.adharHash || user.adharNumber)) {
    user.adharHash = hashAadhaar(normalizedDigits);
    user.adharLast4 = normalizedDigits.slice(-4);
    user.adharNumber = undefined;
    dirty = true;
  }
  if (dirty) {
    await user.save();
  }

  const token = signUserToken(user);
  setAuthCookies(res, token);

  await AuditLog.record({
    actorId: user._id,
    actorRole: user.userType,
    action: 'USER_LOGIN',
    targetType: 'User',
    targetId: user._id.toString(),
    ...getAuditMeta(req),
  });

  res.json(serializeUser(user));
});

// @desc    Sign out user and optionally revoke all active tokens
// @route   POST /api/users/logout
// @access  Public / Optional Auth
const logoutUser = asyncHandler(async (req, res) => {
  if (req.user && req.body?.allDevices) {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  }
  clearAuthCookies(res);
  res.json({ message: 'Signed out successfully' });
});

// @desc    Reset forgotten password using verified mobile OTP + Aadhaar match
// @route   POST /api/users/reset-password
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const adharNumber = normalizeAadhaar(req.body?.adharNumber);
  const mobileNumber = normalizeMobile(req.body?.mobileNumber);
  const verificationToken = req.body?.verificationToken ? String(req.body.verificationToken).trim() : '';
  const newPassword = req.body?.newPassword;

  if (!adharNumber || !mobileNumber || !verificationToken || !newPassword) {
    res.status(400);
    throw new Error('Aadhaar number, mobile number, verified OTP token, and new password are required');
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    res.status(400);
    throw new Error(strength.message);
  }

  const otpRecord = await OtpVerification.findOne({ mobileNumber, purpose: 'reset_password' });
  if (
    !otpRecord ||
    !otpRecord.verifiedTokenHash ||
    Date.now() > otpRecord.expiresAt.getTime() ||
    !timingSafeEqualHex(sha256Hex(verificationToken), otpRecord.verifiedTokenHash)
  ) {
    res.status(403);
    throw new Error('Valid OTP verification is required to reset password');
  }

  const adharHash = hashAadhaar(adharNumber);
  const user = await User.findOne({
    mobileNumber,
    $or: [{ adharHash }, { adharNumber }],
  }).select('+adharNumber');

  if (!user) {
    res.status(404);
    throw new Error('Account details could not be verified');
  }

  const salt = await bcrypt.genSalt(12);
  user.password = await bcrypt.hash(newPassword, salt);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.mustChangePassword = false;
  if (!user.adharHash) {
    user.adharHash = adharHash;
    user.adharLast4 = adharNumber.slice(-4);
    user.adharNumber = undefined;
  }
  await user.save();

  await OtpVerification.deleteOne({ _id: otpRecord._id });
  clearAuthCookies(res);

  await AuditLog.record({
    actorId: user._id,
    actorRole: user.userType,
    action: 'PASSWORD_RESET',
    targetType: 'User',
    targetId: user._id.toString(),
    ...getAuditMeta(req),
  });

  res.json({ message: 'Password updated successfully. Please sign in.' });
});

// @desc    Change authenticated user's password and revoke older tokens
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};

  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Current password and new password are required');
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    res.status(400);
    throw new Error(strength.message);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const matches = await bcrypt.compare(currentPassword, user.password);
  if (!matches) {
    res.status(401);
    throw new Error('Current password is incorrect');
  }

  const salt = await bcrypt.genSalt(12);
  user.password = await bcrypt.hash(newPassword, salt);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.mustChangePassword = false;
  await user.save();

  const token = signUserToken(user);
  setAuthCookies(res, token);

  await AuditLog.record({
    actorId: user._id,
    actorRole: user.userType,
    action: 'PASSWORD_CHANGED',
    targetType: 'User',
    targetId: user._id.toString(),
    ...getAuditMeta(req),
  });

  res.json(serializeUser(user));
});

// @desc    Update authenticated user profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const { name, mobileNumber, currentPassword } = req.body || {};

  if (name !== undefined) {
    const trimmedName = String(name).trim();
    if (!trimmedName || trimmedName.length > 120) {
      res.status(400);
      throw new Error('Name must be between 1 and 120 characters');
    }
    user.name = trimmedName;
  }

  if (mobileNumber !== undefined) {
    const normalized = normalizeMobile(mobileNumber);
    if (!normalized) {
      res.status(400);
      throw new Error('Mobile Number must be exactly 10 digits');
    }

    if (normalized !== user.mobileNumber) {
      if (!currentPassword || !(await bcrypt.compare(String(currentPassword), user.password))) {
        res.status(403);
        throw new Error('Current password confirmation is required to change mobile number');
      }

      const conflict = await User.findOne({ mobileNumber: normalized });
      if (conflict) {
        res.status(409);
        throw new Error('User with this Mobile Number already exists');
      }
      user.mobileNumber = normalized;
    }
  }

  const updatedUser = await user.save();
  res.json(serializeUser(updatedUser));
});

// @desc    Delete authenticated user's account and personal data
// @route   DELETE /api/users/me
// @access  Private
const deleteMyAccount = asyncHandler(async (req, res) => {
  const password = req.body?.password;
  if (!password) {
    res.status(400);
    throw new Error('Password confirmation is required to delete your account');
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (user.userType === 'admin') {
    res.status(403);
    throw new Error('Administrator accounts cannot be self-deleted');
  }

  const valid = await bcrypt.compare(String(password), user.password);
  if (!valid) {
    res.status(401);
    throw new Error('Incorrect password');
  }

  // Delete user complaints and associated disk media
  const userComplaints = await Complaint.find({ user: user._id });
  for (const c of userComplaints) {
    if (c.image) {
      await safeUnlink(path.join(UPLOADS_DIR, path.basename(c.image)));
    }
    if (c.resolvedImage) {
      await safeUnlink(path.join(UPLOADS_DIR, path.basename(c.resolvedImage)));
    }
  }
  await Complaint.deleteMany({ user: user._id });
  await User.deleteOne({ _id: user._id });

  clearAuthCookies(res);

  await AuditLog.record({
    actorId: user._id,
    actorRole: user.userType,
    action: 'ACCOUNT_DELETED',
    targetType: 'User',
    targetId: user._id.toString(),
    ...getAuditMeta(req),
  });

  res.json({ message: 'Account and associated reports permanently deleted' });
});

module.exports = {
  getCsrfToken,
  getMe,
  loginUser,
  logoutUser,
  registerUser,
  sendOtp,
  verifyOtp,
  resetPassword,
  changePassword,
  updateUserProfile,
  deleteMyAccount,
  serializeUser,
};
