const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const sharp = require('sharp');
const { useMemoryStores, makeUser } = require('./helpers');
process.env.TRUST_PROXY_HOPS = '2';

// The controller keeps a reference to this function, so stub it before the app loads
const aiPriority = require('../utils/aiPriority');
const AI_DOWN = { is_authentic: false, is_screenshot: false, score: 0, relevance: 0, api_failed: true };
let aiReply = AI_DOWN;
aiPriority.verifyImageAuthenticityWithAI = async () => aiReply;

const app = require('../app');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const Counter = require('../models/Counter');
const AuditLog = require('../models/AuditLog');
const pythonManager = require('../utils/pythonManager');
const { UPLOADS_DIR } = require('../middleware/uploadMiddleware');
const { signUserToken } = require('../middleware/authMiddleware');
const { hashAadhaar } = require('../utils/crypto');
const { getTrustProxyHops } = require('../config/env');
const { createAdmin } = require('../scripts/create-admin');

useMemoryStores();
let JPEG;
test.before(async () => {
  JPEG = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#888' } }).jpeg().toBuffer();
});
const GOOD_AI = { is_authentic: true, is_screenshot: false, score: 0.9, relevance: 0.95, category: 'Road', priority: 'High' };

function signIn(t, overrides = {}) {
  const user = makeUser(overrides);
  t.mock.method(User, 'findById', () => ({ select: async () => user }));
  return `Bearer ${signUserToken(user)}`;
}

async function submit(t, { ai = AI_DOWN, local = null, category, photo = true, description = 'Deep pothole' }) {
  aiReply = ai;
  if (local) t.mock.method(pythonManager, 'analyzeImage', async () => local);
  t.mock.method(Counter, 'nextSequence', async () => 1);
  t.mock.method(Complaint, 'create', async (doc) => doc);

  const req = request(app)
    .post('/api/complaints')
    .set('Authorization', signIn(t))
    .field('address', 'Station Road, Hubballi')
    .field('description', description);
  if (category) req.field('category', category);
  if (photo) req.attach('image', JPEG, { filename: 'photo.jpg', contentType: 'image/jpeg' });
  const res = await req;
  if (res.body.image) fs.unlinkSync(path.join(UPLOADS_DIR, path.basename(res.body.image)));
  return res;
}

test('photo report is accepted for review when no checker is available', async (t) => {
  const res = await submit(t, { category: 'Sewage' });
  assert.equal(res.status, 201);
  assert.equal(res.body.category, 'Sewage');
  assert.equal(res.body.isVerified, false);
  assert.equal(res.body.isAuthentic, false);
});

test('photo report passes with Gemini alone', async (t) => {
  const res = await submit(t, { ai: GOOD_AI });
  assert.equal(res.status, 201);
  assert.equal(res.body.category, 'Road');
  assert.equal(res.body.isVerified, true);
  assert.equal(res.body.isAuthentic, true);
});

test('worker replies without loaded models count as unavailable, not as a failed check', async (t) => {
  const local = { scores: { Road: 0 }, auth: { score: 0, is_authentic: false, error: 'Authenticity model not loaded' } };
  const res = await submit(t, { local, category: 'Road' });
  assert.equal(res.status, 201);
  assert.equal(res.body.isVerified, false);
});

test('photos that fail a check are still rejected and removed', async (t) => {
  const before = fs.readdirSync(UPLOADS_DIR).length;
  const cases = [
    [{ ...GOOD_AI, is_screenshot: true }, /Screenshots/],
    [{ ...GOOD_AI, relevance: 0.1 }, /relevant/],
    [{ ...GOOD_AI, is_authentic: false, score: 0.2 }, /authenticity/],
  ];
  for (const [ai, message] of cases) {
    const res = await submit(t, { ai, category: 'Road' });
    assert.equal(res.status, 400);
    assert.match(res.body.message, message);
  }

  const failedLocally = { scores: { Road: 0.5, relevance: 0.9 }, auth: { score: 0.3, is_authentic: false } };
  const res = await submit(t, { local: failedLocally, category: 'Road' });
  assert.equal(res.status, 400);
  assert.equal(fs.readdirSync(UPLOADS_DIR).length, before);
});

test('the department a resident picks is kept, and "Other Issue" is refined by the image check', async (t) => {
  const chosen = await submit(t, { ai: GOOD_AI, category: 'Electricity' });
  assert.equal(chosen.body.category, 'Electricity');
  const other = await submit(t, { ai: GOOD_AI, category: 'Other Issue' });
  assert.equal(other.body.category, 'Road');
});

test('a report without a photo needs a category', async (t) => {
  const missing = await submit(t, { photo: false });
  assert.equal(missing.status, 400);
  assert.match(missing.body.message, /type of issue/i);

  const ok = await submit(t, { photo: false, category: 'Road' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.category, 'Road');
});

test('only an admin can move a complaint to another department, and it is audited', async (t) => {
  const id = new mongoose.Types.ObjectId();
  const complaint = {
    _id: id,
    complaintId: 'CMP-2026-00001',
    category: 'Other Issue',
    priority: 'Medium',
    save: async function save() {
      return this;
    },
  };
  t.mock.method(Complaint, 'findById', async () => complaint);
  const audit = t.mock.method(AuditLog, 'create', async () => ({}));
  const move = (auth, category) =>
    request(app).put(`/api/complaints/${id}/category`).set('Authorization', auth).send({ category });

  const officer = signIn(t, { userType: 'officer', department: 'Road' });
  assert.equal((await move(officer, 'Road')).status, 403);
  assert.equal(complaint.category, 'Other Issue');

  const admin = signIn(t, { userType: 'admin' });
  assert.equal((await move(admin, 'Parks')).status, 400);
  const res = await move(admin, 'Road');
  assert.equal(res.status, 200);
  assert.equal(res.body.category, 'Road');
  assert.equal(audit.mock.callCount(), 1);
  assert.deepEqual(audit.mock.calls[0].arguments[0].details, {
    complaintId: 'CMP-2026-00001',
    from: 'Other Issue',
    to: 'Road',
  });
});

test('visitors behind a TLS proxy and Nginx each get their own rate limit', async (t) => {
  t.mock.method(User, 'findOne', () => ({ select: async () => null }));
  t.mock.method(bcrypt, 'compare', async () => false);
  let account = 1000;
  const login = (visitor) =>
    request(app)
      .post('/api/users/login')
      .set('X-Forwarded-For', `${visitor}, 10.0.0.5`)
      .send({ adharNumber: `CIT-2026-${(account += 1)}`, password: 'x' });

  for (let i = 1; i <= 24; i += 1) {
    assert.equal((await login(`203.0.113.${i}`)).status, 401);
  }
  const same = [];
  for (let i = 0; i < 21; i += 1) same.push((await login('198.51.100.7')).status);
  assert.equal(same[19], 401);
  assert.equal(same[20], 429);

  // A made-up address in front of the real one does not get around the limit
  assert.equal((await login('1.2.3.4, 198.51.100.7')).status, 429);
});

test('TRUST_PROXY_HOPS defaults to 1 and rejects invalid values', () => {
  const saved = process.env.TRUST_PROXY_HOPS;
  try {
    delete process.env.TRUST_PROXY_HOPS;
    assert.equal(getTrustProxyHops(), 1);
    process.env.TRUST_PROXY_HOPS = '0';
    assert.equal(getTrustProxyHops(), 0);
    for (const bad of ['true', '-1', '1.5', '99']) {
      process.env.TRUST_PROXY_HOPS = bad;
      assert.throws(() => getTrustProxyHops(), /TRUST_PROXY_HOPS/);
    }
  } finally {
    process.env.TRUST_PROXY_HOPS = saved;
  }
});

test('createAdmin stores a hashed administrator and refuses a second one without force', async (t) => {
  const details = { name: 'Meera', adharNumber: '1234 5678 9012', mobileNumber: '9876543210', password: 'SecurePass1' };
  let adminExists = false;
  t.mock.method(User, 'exists', async (query) => (query.userType === 'admin' && adminExists ? { _id: 1 } : null));
  t.mock.method(AuditLog, 'create', async () => ({}));
  const create = t.mock.method(User, 'create', async (doc) => {
    await new User(doc).validate();
    return { _id: new mongoose.Types.ObjectId(), ...doc };
  });

  const user = await createAdmin(details);
  assert.equal(user.userType, 'admin');
  assert.equal(user.adharHash, hashAadhaar('123456789012'));
  assert.equal(user.adharNumber, undefined);
  assert.ok(await bcrypt.compare('SecurePass1', user.password));

  await assert.rejects(createAdmin({ ...details, password: 'short' }), /8 and 128/);
  await assert.rejects(createAdmin({ ...details, adharNumber: '123' }), /12 digits/);

  adminExists = true;
  await assert.rejects(createAdmin(details), /already exists/);
  await createAdmin({ ...details, force: true });
  assert.equal(create.mock.callCount(), 2);
});

test('create-admin command exits with an error when it is not configured', () => {
  const run = spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'create-admin.js')], {
    env: { ...process.env, MONGO_URI: '' },
    encoding: 'utf8',
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /MONGO_URI/);
});
