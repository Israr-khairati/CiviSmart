const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const AuditLog = require('../models/AuditLog');
const { disconnectUser } = require('../utils/realtime');
const {
  normalizeAadhaar,
  normalizeMobile,
  maskAadhaar,
  hashAadhaar,
  generateSecurePassword,
} = require('../utils/crypto');

const ALLOWED_DEPARTMENTS = ['Road', 'Electricity', 'Sewage', 'Garbage', 'Water Supply'];

function serializeOfficer(user) {
  const last4 =
    user.adharLast4 ||
    (user.adharNumber ? String(user.adharNumber).slice(-4) : null);
  return {
    _id: user._id,
    name: user.name,
    adharLast4: last4 || 'xxxx',
    adharMasked: maskAadhaar(last4),
    mobileNumber: user.mobileNumber,
    userType: user.userType,
    department: user.department,
    permissions: user.permissions,
    isSuspended: Boolean(user.isSuspended),
    mustChangePassword: Boolean(user.mustChangePassword),
    createdAt: user.createdAt,
  };
}

function getAuditMeta(req) {
  return {
    actorId: req.user._id,
    actorRole: req.user.userType,
    ipAddress: req.ip || null,
    requestId: req.requestId || null,
  };
}

// @desc    Add new officer
// @route   POST /api/admin/officers
// @access  Private/Admin
const addOfficer = asyncHandler(async (req, res) => {
  const name = req.body?.name ? String(req.body.name).trim() : '';
  const adharNumber = normalizeAadhaar(req.body?.adharNumber);
  const mobileNumber = normalizeMobile(req.body?.mobileNumber);
  const department = req.body?.department;
  const permissions = req.body?.permissions;

  if (!name || !adharNumber || !mobileNumber || !department) {
    res.status(400);
    throw new Error('Valid name, 12-digit Aadhaar, 10-digit mobile, and department are required');
  }

  if (!ALLOWED_DEPARTMENTS.includes(department)) {
    res.status(400);
    throw new Error('Invalid municipal department');
  }

  const adharHash = hashAadhaar(adharNumber);
  const userExists = await User.findOne({
    $or: [{ adharHash }, { adharNumber }, { mobileNumber }],
  });

  if (userExists) {
    res.status(409);
    throw new Error('An account with this Aadhaar or mobile number already exists');
  }

  const generatedPassword = generateSecurePassword(12);
  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(generatedPassword, salt);

  const user = await User.create({
    name,
    adharHash,
    adharLast4: adharNumber.slice(-4),
    mobileNumber,
    password: hashedPassword,
    userType: 'officer',
    department,
    mustChangePassword: true,
    permissions: permissions
      ? {
          canRead: permissions.canRead !== undefined ? Boolean(permissions.canRead) : true,
          canWrite: permissions.canWrite !== undefined ? Boolean(permissions.canWrite) : true,
          canDelete: Boolean(permissions.canDelete),
        }
      : {
          canRead: true,
          canWrite: true,
          canDelete: false,
        },
  });

  await AuditLog.record({
    ...getAuditMeta(req),
    action: 'OFFICER_CREATED',
    targetType: 'User',
    targetId: user._id.toString(),
    details: { department: user.department, permissions: user.permissions },
  });

  res.status(201).json({
    ...serializeOfficer(user),
    generatedPassword,
  });
});

// @desc    Get all officers (with optional pagination)
// @route   GET /api/admin/officers
// @access  Private/Admin
const getOfficers = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const officers = await User.find({ userType: 'officer' })
    .select('-password -adharHash -adharNumber')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const mapped = officers.map(serializeOfficer);
  if (req.query.paginated === 'true') {
    const total = await User.countDocuments({ userType: 'officer' });
    return res.json({
      items: mapped,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  res.json(mapped);
});

// @desc    Reset officer password & revoke active sessions
// @route   PUT /api/admin/officers/:id/reset-password
// @access  Private/Admin
const resetOfficerPassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user || user.userType !== 'officer') {
    res.status(404);
    throw new Error('Officer not found');
  }

  const newPassword = generateSecurePassword(12);
  const salt = await bcrypt.genSalt(12);

  user.password = await bcrypt.hash(newPassword, salt);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.mustChangePassword = true;
  user.mfaEnabled = false;
  user.mfaSecret = undefined;
  user.mfaRecoveryHashes = undefined;
  await user.save();
  disconnectUser(req.app, user._id);

  await AuditLog.record({
    ...getAuditMeta(req),
    action: 'OFFICER_PASSWORD_RESET',
    targetType: 'User',
    targetId: user._id.toString(),
  });

  res.json({
    ...serializeOfficer(user),
    generatedPassword: newPassword,
  });
});

// @desc    Update officer details
// @route   PUT /api/admin/officers/:id
// @access  Private/Admin
const updateOfficer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user || user.userType !== 'officer') {
    res.status(404);
    throw new Error('Officer not found');
  }

  const { name, adharNumber, mobileNumber, department, permissions } = req.body || {};

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (!trimmed) {
      res.status(400);
      throw new Error('Officer name cannot be empty');
    }
    user.name = trimmed;
  }

  if (department !== undefined) {
    if (!ALLOWED_DEPARTMENTS.includes(department)) {
      res.status(400);
      throw new Error('Invalid municipal department');
    }
    user.department = department;
  }

  if (adharNumber !== undefined && String(adharNumber).trim() !== '') {
    const normalized = normalizeAadhaar(adharNumber);
    if (!normalized) {
      res.status(400);
      throw new Error('Aadhaar Number must be exactly 12 digits');
    }
    const newHash = hashAadhaar(normalized);
    if (newHash !== user.adharHash) {
      const conflict = await User.findOne({
        _id: { $ne: user._id },
        $or: [{ adharHash: newHash }, { adharNumber: normalized }],
      });
      if (conflict) {
        res.status(409);
        throw new Error('User with this Aadhaar Number already exists');
      }
      user.adharHash = newHash;
      user.adharLast4 = normalized.slice(-4);
      user.adharNumber = undefined;
    }
  }

  if (mobileNumber !== undefined && String(mobileNumber).trim() !== '') {
    const normalizedMobile = normalizeMobile(mobileNumber);
    if (!normalizedMobile) {
      res.status(400);
      throw new Error('Mobile Number must be exactly 10 digits');
    }
    if (normalizedMobile !== user.mobileNumber) {
      const conflict = await User.findOne({ _id: { $ne: user._id }, mobileNumber: normalizedMobile });
      if (conflict) {
        res.status(409);
        throw new Error('User with this Mobile Number already exists');
      }
      user.mobileNumber = normalizedMobile;
    }
  }

  if (permissions) {
    user.permissions = {
      canRead: permissions.canRead !== undefined ? Boolean(permissions.canRead) : user.permissions.canRead,
      canWrite: permissions.canWrite !== undefined ? Boolean(permissions.canWrite) : user.permissions.canWrite,
      canDelete: permissions.canDelete !== undefined ? Boolean(permissions.canDelete) : user.permissions.canDelete,
    };
  }

  const updatedUser = await user.save();

  await AuditLog.record({
    ...getAuditMeta(req),
    action: 'OFFICER_UPDATED',
    targetType: 'User',
    targetId: updatedUser._id.toString(),
    details: { department: updatedUser.department, permissions: updatedUser.permissions },
  });

  res.json(serializeOfficer(updatedUser));
});

// @desc    Suspend or unsuspend an officer account
// @route   PUT /api/admin/officers/:id/suspend
// @access  Private/Admin
const toggleOfficerSuspension = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user || user.userType !== 'officer') {
    res.status(404);
    throw new Error('Officer not found');
  }

  user.isSuspended =
    req.body?.isSuspended !== undefined ? Boolean(req.body.isSuspended) : !user.isSuspended;
  if (user.isSuspended) {
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }
  await user.save();
  if (user.isSuspended) disconnectUser(req.app, user._id);

  await AuditLog.record({
    ...getAuditMeta(req),
    action: user.isSuspended ? 'OFFICER_SUSPENDED' : 'OFFICER_ACTIVATED',
    targetType: 'User',
    targetId: user._id.toString(),
  });

  res.json(serializeOfficer(user));
});

// @desc    Delete officer
// @route   DELETE /api/admin/officers/:id
// @access  Private/Admin
const deleteOfficer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user || user.userType !== 'officer') {
    res.status(404);
    throw new Error('Officer not found');
  }

  await user.deleteOne();
  disconnectUser(req.app, user._id);

  await AuditLog.record({
    ...getAuditMeta(req),
    action: 'OFFICER_DELETED',
    targetType: 'User',
    targetId: req.params.id,
  });

  res.json({ message: 'Officer removed successfully' });
});

// @desc    Get dashboard analytics
// @route   GET /api/admin/analytics
// @access  Private/Admin
const getAnalytics = asyncHandler(async (req, res) => {
  const [totalComplaints, pendingComplaints, inProgressComplaints, resolvedComplaints, highPriorityComplaints] =
    await Promise.all([
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: 'Pending' }),
      Complaint.countDocuments({ status: 'In Progress' }),
      Complaint.countDocuments({ status: 'Resolved' }),
      Complaint.countDocuments({ priority: 'High' }),
    ]);

  const [categoryStats, statusStats, recentComplaints] = await Promise.all([
    Complaint.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
        },
      },
    ]),
    Complaint.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Complaint.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .select('complaintId category status priority createdAt'),
  ]);

  res.json({
    summary: {
      total: totalComplaints,
      pending: pendingComplaints,
      inProgress: inProgressComplaints,
      resolved: resolvedComplaints,
      highPriority: highPriorityComplaints,
    },
    categoryStats,
    statusStats,
    recentComplaints,
  });
});

// @desc    Get immutable audit logs
// @route   GET /api/admin/audit-logs
// @access  Private/Admin
const getAuditLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const [items, total] = await Promise.all([
    AuditLog.find({})
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('actorId', 'name userType'),
    AuditLog.countDocuments(),
  ]);

  res.json({
    items,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

module.exports = {
  addOfficer,
  getOfficers,
  resetOfficerPassword,
  updateOfficer,
  toggleOfficerSuspension,
  deleteOfficer,
  getAnalytics,
  getAuditLogs,
  serializeOfficer,
};
