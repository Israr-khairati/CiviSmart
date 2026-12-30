/** Settings and in-memory stand-ins for tests that run without a database. Load this before the app. */
process.env.NODE_ENV = 'test';
process.env.ENABLE_PYTHON_WORKER = 'false';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long';
process.env.AADHAAR_HMAC_SECRET = 'test-aadhaar-hmac-secret-at-least-32-chars';
process.env.GEMINI_API_KEY = '';

const mongoose = require('mongoose');
const Quota = require('../models/Quota');
const RevokedSession = require('../models/RevokedSession');
const AuditLog = require('../models/AuditLog');

const counts = new Map();
const revoked = new Set();

function useMemoryStores() {
  Quota.hit = async (key) => {
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts.get(key);
  };
  Quota.peek = async (key) => counts.get(key) || 0;
  Quota.clear = async (key) => void counts.delete(key);
  RevokedSession.exists = async ({ _id }) => (revoked.has(_id) ? { _id } : null);
  RevokedSession.updateOne = async ({ _id }) => void revoked.add(_id);
  AuditLog.create = async () => ({});
}

function makeUser(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: 'Test User',
    citizenId: 'CIT-2026-0001',
    mobileNumber: '9876543210',
    userType: 'citizen',
    department: 'None',
    permissions: { canRead: true, canWrite: true, canDelete: false },
    tokenVersion: 0,
    isSuspended: false,
    mfaEnabled: overrides.userType === 'admin',
    save: async function save() {
      return this;
    },
    ...overrides,
  };
}

module.exports = { counts, useMemoryStores, makeUser };
