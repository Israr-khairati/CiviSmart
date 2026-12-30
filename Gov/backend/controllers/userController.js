const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const twilio = require('twilio');
const User = require('../models/User');
const Counter = require('../models/Counter');
const OtpVerification = require('../models/OtpVerification');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const Quota = require('../models/Quota');
const RevokedSession = require('../models/RevokedSession');
const QRCode = require('qrcode');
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
  extractTokenFromRequest,
  verifySession,
} = require('../middleware/authMiddleware');
const { safeUnlink, UPLOADS_DIR } = require('../middleware/uploadMiddleware');
const { generateTotpSecret, matchTotp, encryptSecret, decryptSecret } = require('../utils/totp');
const { disconnectUser, disconnectSession } = require('../utils/realtime');
const { requireHuman } = require('../utils/captcha');
const { sendAlert } = require('../utils/alerts');
const httpError = require('../utils/httpError');
const path = require('path');
const logger = require('../utils/logger');

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 45 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const LOGIN_MAX_DAILY_FAILURES = 100;
const KNOWN_ADDRESS_MS = 30 * DAY_MS;
const MFA_MAX_ATTEMPTS = 6;
// Compared against when the account does not exist, so both cases take the same time
const UNKNOWN_USER_HASH = bcrypt.hashSync(generateOpaqueToken(16), 12);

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
    mfaEnabled: Boolean(user.mfaEnabled),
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

  await requireHuman(req);
  const isReset = purpose === 'reset_password';
  const resetReply = { message: 'If this mobile number is registered, a verification code has been sent.' };

  // Every reply to a password reset is the same, so it never reveals which numbers are registered
  if (isReset && !(await User.exists({ mobileNumber }))) {
    return res.status(200).json(resetReply);
  }

  try {
    await reserveSms(mobileNumber);
    const otp = await storeOtp(mobileNumber, purpose);
    const delivery = deliverOtp(mobileNumber, purpose, otp, req.requestId);
    if (!isReset) await delivery;
    else delivery.catch(() => {});
  } catch (err) {
    if (!isReset || !err.status) throw err;
  }

  return res.status(200).json(isReset ? resetReply : { message: 'Verification code sent successfully' });
});

/** Stop automated requests from running up the SMS bill or flooding one phone. */
async function reserveSms(mobileNumber) {
  const perNumber = parseInt(process.env.SMS_DAILY_LIMIT_PER_NUMBER, 10) || 8;
  const overall = parseInt(process.env.SMS_DAILY_LIMIT, 10) || 1000;
  if ((await Quota.hit(`sms:${sha256Hex(mobileNumber)}`, DAY_MS)) > perNumber) {
    throw httpError(429, 'Too many codes were requested for this number today. Please try again tomorrow.');
  }
  if ((await Quota.hit('sms:all', DAY_MS)) > overall) {
    await sendAlert('sms-limit', 'the daily SMS limit was reached. New sign-ups and password resets are paused.');
    throw httpError(503, 'Verification codes are unavailable right now. Please try again later.', 'SMS_LIMIT');
  }
}

/** Save a new code. The unique index lets only one request through per number during the waiting time. */
async function storeOtp(mobileNumber, purpose) {
  const otp = generateNumericOtp();
  const now = Date.now();
  try {
    await OtpVerification.findOneAndUpdate(
      { mobileNumber, purpose, lastSentAt: { $lte: new Date(now - OTP_COOLDOWN_MS) } },
      {
        $set: {
          otpHash: sha256Hex(otp),
          attempts: 0,
          verifiedTokenHash: null,
          lastSentAt: new Date(now),
          expiresAt: new Date(now + OTP_TTL_MS),
        },
      },
      { upsert: true }
    );
  } catch (err) {
    if (err.code === 11000) throw httpError(429, 'Please wait before requesting another verification code');
    throw err;
  }
  return otp;
}

async function deliverOtp(mobileNumber, purpose, otp, requestId) {
  try {
    await getTwilioClient().messages.create({
      body: `Your CiviSmart verification code is ${otp}. Valid for 10 minutes. Do not share this code.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: `+91${mobileNumber}`,
    });
    logger.info('OTP dispatched via SMS', { requestId, purpose });
  } catch (error) {
    logger.error('Failed to send OTP SMS', { requestId, error: error.message });
    await OtpVerification.deleteOne({ mobileNumber, purpose });
    await sendAlert('sms', 'verification codes could not be sent by SMS.');
    throw httpError(503, 'Unable to deliver SMS verification code right now. Please try again later.', 'SMS_FAILED');
  }
}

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

  // Count the attempt and read the code in one step, so parallel guesses cannot get extra tries
  const record = await OtpVerification.findOneAndUpdate(
    { mobileNumber, purpose, otpHash: { $ne: null }, attempts: { $lt: OTP_MAX_ATTEMPTS }, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' }
  );
  if (!record || !timingSafeEqualHex(sha256Hex(otp), record.otpHash)) {
    throw httpError(400, 'Incorrect or expired code. Check it, or request a new one.');
  }

  const verificationToken = generateOpaqueToken(24);
  const used = await OtpVerification.updateOne(
    { _id: record._id, otpHash: record.otpHash },
    {
      $set: {
        otpHash: null,
        verifiedTokenHash: sha256Hex(verificationToken),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    }
  );
  if (used.modifiedCount !== 1) throw httpError(400, 'This code was already used. Please request a new one.');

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
  if (req.body?.consent !== true && req.body?.consent !== 'true') {
    throw httpError(400, 'Please agree to the privacy notice and terms to register');
  }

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
    consentAt: new Date(),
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

  // Counted per account and address, so a stranger cannot lock the owner out. The reply is the same
  // whether or not the account exists. The daily limit covers guessing from many addresses, and
  // does not apply to an address that has signed in to this account before.
  const accountKey = `login:${sha256Hex(normalizedDigits || identifier.toUpperCase())}`;
  const addressKey = `${accountKey}:${sha256Hex(req.ip)}`;
  const knownKey = `known:${addressKey}`;
  if (
    (await Quota.hit(addressKey, LOGIN_WINDOW_MS)) > LOGIN_MAX_FAILURES ||
    ((await Quota.peek(accountKey, DAY_MS)) >= LOGIN_MAX_DAILY_FAILURES && !(await Quota.peek(knownKey, KNOWN_ADDRESS_MS)))
  ) {
    throw httpError(429, 'Too many sign-in attempts. Please wait 15 minutes, or reset your password.');
  }

  const user = await User.findOne(query).select('+adharNumber +mfaSecret +mfaLastStep +mfaRecoveryHashes');
  const isMatch = await bcrypt.compare(password, user ? user.password : UNKNOWN_USER_HASH);
  if (!user || !isMatch) {
    await Quota.hit(accountKey, DAY_MS);
    if (user) await recordLoginFailure(req, user);
    throw httpError(401, 'Invalid credentials');
  }

  if (user.isSuspended) {
    throw httpError(403, 'Account is suspended. Contact your administrator.');
  }

  if (user.mfaEnabled) {
    const code = req.body?.mfaCode ? String(req.body.mfaCode).trim() : '';
    if (!code) {
      await Quota.clear(addressKey, LOGIN_WINDOW_MS);
      throw httpError(401, 'Enter the code from your authenticator app', 'MFA_REQUIRED');
    }
    // Codes have their own limit, because the password step clears the one above
    if ((await Quota.hit(`mfa:${user._id}`, LOGIN_WINDOW_MS)) > MFA_MAX_ATTEMPTS) {
      throw httpError(429, 'Too many codes were entered. Please wait 15 minutes.');
    }
    if (!(await consumeMfaCode(user, code))) {
      await recordLoginFailure(req, user);
      throw httpError(401, 'That code is not valid. Enter the newest code from your app.', 'MFA_INVALID');
    }
    await Quota.clear(`mfa:${user._id}`, LOGIN_WINDOW_MS);
  }
  await Quota.clear(addressKey, LOGIN_WINDOW_MS);
  await Quota.hit(knownKey, KNOWN_ADDRESS_MS);

  // Opportunistically migrate legacy plaintext Aadhaar records to keyed HMAC + last4
  let dirty = false;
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
  const { token } = extractTokenFromRequest(req);
  if (token) {
    try {
      const { user, decoded } = await verifySession(token);
      if (req.body?.allDevices) {
        await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
        disconnectUser(req.app, user._id);
      } else if (decoded.jti) {
        await RevokedSession.updateOne(
          { _id: decoded.jti },
          { $set: { expiresAt: new Date(decoded.exp * 1000) } },
          { upsert: true }
        );
        disconnectSession(req.app, decoded.jti);
      }
    } catch (err) {
      if (!err.status) throw err; // An expired session needs no further work
    }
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
  user.mustChangePassword = false;
  if (!user.adharHash) {
    user.adharHash = adharHash;
    user.adharLast4 = adharNumber.slice(-4);
    user.adharNumber = undefined;
  }
  await user.save();
  disconnectUser(req.app, user._id);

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

  if (typeof currentPassword !== 'string' || !currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Current password and new password are required');
  }
  if (currentPassword === newPassword) throw httpError(400, 'The new password must be different from the current one');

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
  disconnectUser(req.app, user._id);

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

  const { name, mobileNumber, currentPassword, verificationToken } = req.body || {};
  let previousNumber = null;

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

      const proof = await OtpVerification.findOne({ mobileNumber: normalized, purpose: 'profile_phone' });
      if (
        !proof?.verifiedTokenHash ||
        Date.now() > proof.expiresAt.getTime() ||
        !timingSafeEqualHex(sha256Hex(String(verificationToken || '')), proof.verifiedTokenHash)
      ) {
        throw httpError(403, 'Please confirm the new mobile number with the code we send to it', 'PHONE_NOT_VERIFIED');
      }
      await OtpVerification.deleteOne({ _id: proof._id });
      previousNumber = user.mobileNumber;
      user.mobileNumber = normalized;
    }
  }

  const updatedUser = await user.save();
  if (previousNumber) {
    await AuditLog.record({
      actorId: user._id,
      actorRole: user.userType,
      action: 'MOBILE_NUMBER_CHANGED',
      targetType: 'User',
      targetId: user._id.toString(),
      ...getAuditMeta(req),
    });
  }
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
  await OtpVerification.deleteMany({ mobileNumber: user.mobileNumber });
  disconnectUser(req.app, user._id);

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

// @desc    Download everything stored about the signed-in user
// @route   GET /api/users/me/export
// @access  Private
const exportMyData = asyncHandler(async (req, res) => {
  const [reports, activity] = await Promise.all([
    Complaint.find({ user: req.user._id }).select('-user -__v').sort({ createdAt: -1 }).lean(),
    AuditLog.find({ actorId: req.user._id }).select('action ipAddress createdAt -_id').sort({ createdAt: -1 }).lean(),
  ]);
  res.setHeader('Content-Disposition', 'attachment; filename="civismart-my-data.json"');
  res.json({
    exportedAt: new Date(),
    profile: { ...serializeUser(req.user), createdAt: req.user.createdAt, consentAt: req.user.consentAt },
    reports,
    activity,
  });
});

/** Accept an authenticator code or a recovery code. Each can be used only once. */
async function consumeMfaCode(user, code) {
  const step = matchTotp(decryptSecret(user.mfaSecret), code);
  const change =
    step !== null
      ? [{ $or: [{ mfaLastStep: null }, { mfaLastStep: { $lt: step } }] }, { $set: { mfaLastStep: step } }]
      : [
          { mfaRecoveryHashes: sha256Hex(code.toUpperCase()) },
          { $pull: { mfaRecoveryHashes: sha256Hex(code.toUpperCase()) } },
        ];
  const result = await User.updateOne({ _id: user._id, ...change[0] }, change[1]);
  return result.modifiedCount === 1;
}

async function recordLoginFailure(req, user) {
  await AuditLog.record({
    actorId: user._id,
    actorRole: user.userType,
    action: 'LOGIN_FAILED',
    targetType: 'User',
    targetId: user._id.toString(),
    ...getAuditMeta(req),
  });
}

async function requirePassword(user, password) {
  if (typeof password !== 'string' || !(await bcrypt.compare(password, user.password))) {
    throw httpError(403, 'Current password is incorrect');
  }
}

const recordMfaChange = (req, action) =>
  AuditLog.record({
    actorId: req.user._id,
    actorRole: req.user.userType,
    action,
    targetType: 'User',
    targetId: req.user._id.toString(),
    ...getAuditMeta(req),
  });

// @desc    Start two-step sign-in: create a secret for an authenticator app
// @route   POST /api/users/mfa/setup
// @access  Private
const setupMfa = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  await requirePassword(user, req.body?.password);
  if (user.mfaEnabled) throw httpError(409, 'Two-step sign-in is already on');

  const secret = generateTotpSecret();
  user.mfaSecret = encryptSecret(secret);
  await user.save();

  const uri = `otpauth://totp/CiviSmart:${encodeURIComponent(user.name)}?secret=${secret}&issuer=CiviSmart`;
  res.json({ secret, qrCode: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) });
});

// @desc    Finish two-step sign-in with a first code; returns one-time recovery codes
// @route   POST /api/users/mfa/enable
// @access  Private
const enableMfa = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+mfaSecret');
  if (user.mfaEnabled || !user.mfaSecret) throw httpError(409, 'Start the setup again');
  if ((await Quota.hit(`mfa:${user._id}`, LOGIN_WINDOW_MS)) > MFA_MAX_ATTEMPTS) {
    throw httpError(429, 'Too many codes were entered. Please wait 15 minutes.');
  }

  const step = matchTotp(decryptSecret(user.mfaSecret), String(req.body?.code || '').trim());
  if (step === null) throw httpError(400, 'That code is not valid. Enter the newest code from your app.');

  const recoveryCodes = Array.from({ length: 8 }, () => {
    const raw = generateOpaqueToken(5).toUpperCase();
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  user.mfaEnabled = true;
  user.mfaLastStep = step;
  user.mfaRecoveryHashes = recoveryCodes.map(sha256Hex);
  user.tokenVersion = (user.tokenVersion || 0) + 1; // Sign out sessions that skipped the second step
  await user.save();
  disconnectUser(req.app, user._id);
  setAuthCookies(res, signUserToken(user));
  await recordMfaChange(req, 'MFA_ENABLED');
  res.json({ recoveryCodes, user: serializeUser(user) });
});

// @desc    Turn two-step sign-in off (required for administrators, so not available to them)
// @route   POST /api/users/mfa/disable
// @access  Private
const disableMfa = asyncHandler(async (req, res) => {
  if (req.user.userType === 'admin') throw httpError(403, 'Administrators must use two-step sign-in');
  const user = await User.findById(req.user._id);
  await requirePassword(user, req.body?.password);
  user.mfaEnabled = false;
  user.mfaSecret = undefined;
  user.mfaLastStep = undefined;
  user.mfaRecoveryHashes = undefined;
  await user.save();
  await recordMfaChange(req, 'MFA_DISABLED');
  res.json(serializeUser(user));
});

module.exports = {
  exportMyData,
  setupMfa,
  enableMfa,
  disableMfa,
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
