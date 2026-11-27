const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.ENABLE_PYTHON_WORKER = 'false';
process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long';
process.env.AADHAAR_HMAC_SECRET = 'test-aadhaar-hmac-secret-at-least-32-chars';

const app = require('../app');
const User = require('../models/User');
const OtpVerification = require('../models/OtpVerification');
const Complaint = require('../models/Complaint');
const { hashAadhaar, sha256Hex } = require('../utils/crypto');
const { signUserToken, AUTH_COOKIE_NAME } = require('../middleware/authMiddleware');

function makeUser(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: 'Test User',
    adharHash: hashAadhaar('123456789012'),
    adharLast4: '9012',
    citizenId: 'CIT-2026-0001',
    mobileNumber: '9876543210',
    password: bcrypt.hashSync('SecurePass1', 4),
    userType: 'citizen',
    department: 'None',
    permissions: { canRead: true, canWrite: true, canDelete: false },
    tokenVersion: 0,
    isSuspended: false,
    failedLoginAttempts: 0,
    lockUntil: null,
    save: async function save() {
      return this;
    },
    ...overrides,
  };
}

test('HTTP security headers and non-stack error handling are active', async () => {
  const res = await request(app).get('/api/test');
  assert.equal(res.status, 200);
  assert.ok(res.headers['x-request-id']);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN');

  const notFound = await request(app).get('/api/does-not-exist');
  assert.equal(notFound.status, 404);
  assert.equal(notFound.body.stack, undefined);
});

test('CORS rejects untrusted external origins without wildcard', async () => {
  const res = await request(app).get('/api/test').set('Origin', 'https://evil-attacker.example');
  assert.equal(res.status, 403);
  assert.equal(res.headers['access-control-allow-origin'], undefined);
});

test('/health reports degraded (503) when database is disconnected', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 503);
  assert.equal(res.body.database, 'disconnected');
});

test('GET /api/complaints/public requires authentication and omits user PII', async (t) => {
  const unauthRes = await request(app).get('/api/complaints/public');
  assert.equal(unauthRes.status, 401);

  const citizen = makeUser();
  t.mock.method(User, 'findById', () => ({
    select: async () => citizen,
  }));
  t.mock.method(Complaint, 'find', () => ({
    sort: () => ({
      limit: () => ({
        select: async () => [
          {
            _id: 'cmp1',
            complaintId: 'CMP-2026-00001',
            category: 'Road',
            priority: 'High',
            status: 'Pending',
            address: '12 Main Street, Ward 4, Hubballi',
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    }),
  }));

  const token = signUserToken(citizen);
  const authRes = await request(app)
    .get('/api/complaints/public')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(authRes.status, 200);
  assert.equal(authRes.body.length, 1);
  assert.equal(authRes.body[0].area, 'Ward 4, Hubballi');
  assert.equal(authRes.body[0].user, undefined);
  assert.equal(authRes.body[0].mobileNumber, undefined);
});

test('POST /api/users blocks registration without valid server OTP verification token', async (t) => {
  t.mock.method(OtpVerification, 'findOne', async () => null);
  const res = await request(app).post('/api/users').send({
    name: 'Bypass Attempt',
    adharNumber: '123456789012',
    mobileNumber: '9876543210',
    password: 'ValidPass1',
    verificationToken: 'forged-token',
  });
  assert.equal(res.status, 403);
  assert.match(res.body.message, /OTP verification/i);
});

test('OTP verification locks out after exceeding max attempts', async (t) => {
  const mockRecord = {
    _id: 'otp1',
    mobileNumber: '9876543210',
    purpose: 'register',
    otpHash: sha256Hex('111111'),
    attempts: 5,
    maxAttempts: 5,
    expiresAt: new Date(Date.now() + 60000),
  };

  t.mock.method(OtpVerification, 'findOne', async () => mockRecord);
  let deleted = false;
  t.mock.method(OtpVerification, 'deleteOne', async () => {
    deleted = true;
  });

  const res = await request(app).post('/api/users/verify-otp').send({
    mobileNumber: '9876543210',
    otp: '000000',
    purpose: 'register',
  });

  assert.equal(res.status, 429);
  assert.equal(deleted, true);
});

test('Suspended user and revoked tokenVersion cannot access protected routes', async (t) => {
  const suspendedUser = makeUser({ isSuspended: true });
  t.mock.method(User, 'findById', () => ({
    select: async () => suspendedUser,
  }));

  const suspendedToken = signUserToken(suspendedUser);
  const res1 = await request(app)
    .get('/api/users/me')
    .set('Authorization', `Bearer ${suspendedToken}`);
  assert.equal(res1.status, 403);

  const activeUser = makeUser({ isSuspended: false, tokenVersion: 2 });
  t.mock.method(User, 'findById', () => ({
    select: async () => activeUser,
  }));
  const staleJwt = jwt.sign(
    { id: activeUser._id.toString(), tv: 1 },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  const res2 = await request(app)
    .get('/api/users/me')
    .set('Authorization', `Bearer ${staleJwt}`);
  assert.equal(res2.status, 401);
});

test('Cookie-authenticated mutation rejects missing CSRF header', async (t) => {
  const citizen = makeUser();
  t.mock.method(User, 'findById', () => ({
    select: async () => citizen,
  }));
  const token = signUserToken(citizen);

  const res = await request(app)
    .put('/api/users/profile')
    .set('Cookie', [`${AUTH_COOKIE_NAME}=${token}`, 'XSRF-TOKEN=valid-csrf-value'])
    .send({ name: 'New Name' });

  assert.equal(res.status, 403);
  assert.match(res.body.message, /CSRF/i);
});

test('Officer cannot update or delete complaint outside their department (IDOR guard)', async (t) => {
  const roadOfficer = makeUser({
    userType: 'officer',
    department: 'Road',
    permissions: { canRead: true, canWrite: true, canDelete: true },
  });
  const sewageComplaint = {
    _id: new mongoose.Types.ObjectId(),
    complaintId: 'CMP-2026-00099',
    category: 'Sewage',
    status: 'Pending',
    user: new mongoose.Types.ObjectId(),
  };

  t.mock.method(User, 'findById', () => ({
    select: async () => roadOfficer,
  }));
  t.mock.method(Complaint, 'findById', async () => sewageComplaint);

  const officerToken = signUserToken(roadOfficer);

  const updateRes = await request(app)
    .put(`/api/complaints/${sewageComplaint._id}/status`)
    .set('Authorization', `Bearer ${officerToken}`)
    .send({ status: 'In Progress' });
  assert.equal(updateRes.status, 403);
  assert.match(updateRes.body.message, /outside your assigned department/i);

  const deleteRes = await request(app)
    .delete(`/api/complaints/${sewageComplaint._id}`)
    .set('Authorization', `Bearer ${officerToken}`);
  assert.equal(deleteRes.status, 403);
  assert.match(deleteRes.body.message, /outside your assigned department/i);
});

test('Media endpoint blocks path traversal and unauthorized requests', async () => {
  const res = await request(app).get('/api/complaints/media/..%2Fpackage.json');
  assert.equal(res.status, 401);

  const user = makeUser();
  const token = signUserToken(user);
  const badNameRes = await request(app)
    .get('/api/complaints/media/..%2Fpackage.json')
    .set('Authorization', `Bearer ${token}`);
  // Express/Auth rejects or controller invalid-filename returns 400/401/404
  assert.ok([400, 401, 403, 404].includes(badNameRes.status));
});

test('Oversized and spoofed image uploads are rejected cleanly', async (t) => {
  const citizen = makeUser();
  t.mock.method(User, 'findById', () => ({
    select: async () => citizen,
  }));
  const token = signUserToken(citizen);

  const spoofedBuf = Buffer.from('<html onload="alert(1)">not an image</html>');
  const spoofRes = await request(app)
    .post('/api/complaints')
    .set('Authorization', `Bearer ${token}`)
    .field('address', 'Main Road, Hubballi')
    .attach('image', spoofedBuf, { filename: 'photo.jpg', contentType: 'image/jpeg' });

  assert.equal(spoofRes.status, 400);
  assert.match(spoofRes.body.message, /signature/i);
});
