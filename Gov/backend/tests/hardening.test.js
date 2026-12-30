const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const sharp = require('sharp');
const { io: connect } = require('socket.io-client');
const { useMemoryStores, makeUser } = require('./helpers');

useMemoryStores();
process.env.TRUST_PROXY_HOPS = '1';

const app = require('../app');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const Counter = require('../models/Counter');
const AuditLog = require('../models/AuditLog');
const OtpVerification = require('../models/OtpVerification');
const { UPLOADS_DIR } = require('../middleware/uploadMiddleware');
const { signUserToken } = require('../middleware/authMiddleware');
const { sha256Hex } = require('../utils/crypto');
const { totpAt, matchTotp, currentStep, encryptSecret, decryptSecret } = require('../utils/totp');
const { stripUnsafeKeys } = require('../middleware/sanitizeMiddleware');
const { createSocketServer, clientAddress } = require('../socket');

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const PASSWORD = 'SecurePass1';

/** Let every lookup return this user, whether or not the caller chains select(). */
function useUser(t, overrides) {
  const user = makeUser({ password: bcrypt.hashSync(PASSWORD, 4), ...overrides });
  const query = () => Object.assign(Promise.resolve(user), { select: async () => user });
  t.mock.method(User, 'findById', query);
  t.mock.method(User, 'findOne', query);
  return { user, auth: `Bearer ${signUserToken(user)}` };
}

let visitor = 0;
const from = (req) => req.set('X-Forwarded-For', `203.0.113.${(visitor += 1)}`);

test('AUTH-1: a temporary password only allows choosing a new one', async (t) => {
  const { auth } = useUser(t, { userType: 'officer', department: 'Road', mustChangePassword: true });
  const blocked = await request(app).get('/api/complaints/admin/all').set('Authorization', auth);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await request(app).get('/api/users/me').set('Authorization', auth)).status, 200);

  const change = (newPassword) =>
    from(request(app).put('/api/users/change-password')).set('Authorization', auth).send({ currentPassword: PASSWORD, newPassword });
  assert.equal((await change(PASSWORD)).status, 400);
  const changed = await change('AnotherPass2');
  assert.equal(changed.status, 200);
  assert.equal(changed.body.mustChangePassword, false);
});

test('AUTH-3: administrators must set up two-step sign-in before they can do anything', async (t) => {
  const { auth, user } = useUser(t, { userType: 'admin', mfaEnabled: false });
  const blocked = await request(app).get('/api/admin/officers').set('Authorization', auth);
  assert.equal(blocked.body.code, 'MFA_SETUP_REQUIRED');

  const post = (url, body) => from(request(app).post(url)).set('Authorization', auth).send(body);
  assert.equal((await post('/api/users/mfa/setup', { password: 'wrong' })).status, 403);
  const setup = await post('/api/users/mfa/setup', { password: PASSWORD });
  assert.match(setup.body.qrCode, /^data:image\/png/);
  assert.ok(!user.mfaSecret.includes(setup.body.secret));

  assert.equal((await post('/api/users/mfa/enable', { code: '12345' })).status, 400);
  const enabled = await post('/api/users/mfa/enable', { code: totpAt(setup.body.secret, currentStep()) });
  assert.equal(enabled.status, 200);
  assert.equal(enabled.body.recoveryCodes.length, 8);
  assert.equal(user.mfaEnabled, true);
});

test('AUTH-3: sign-in asks for a code, and each code works once', async (t) => {
  const { user } = useUser(t, {
    userType: 'admin',
    mfaSecret: encryptSecret(SECRET),
    mfaRecoveryHashes: [sha256Hex('ABCDE-12345')],
  });
  t.mock.method(User, 'updateOne', async (filter, update) => {
    if (update.$set) {
      const fresh = !user.mfaLastStep || user.mfaLastStep < update.$set.mfaLastStep;
      if (fresh) user.mfaLastStep = update.$set.mfaLastStep;
      return { modifiedCount: fresh ? 1 : 0 };
    }
    const at = user.mfaRecoveryHashes.indexOf(filter.mfaRecoveryHashes);
    if (at >= 0) user.mfaRecoveryHashes.splice(at, 1);
    return { modifiedCount: at >= 0 ? 1 : 0 };
  });
  const login = (mfaCode) =>
    from(request(app).post('/api/users/login')).send({ adharNumber: '9876543210', password: PASSWORD, mfaCode });

  assert.equal((await login()).body.code, 'MFA_REQUIRED');
  assert.equal((await login('000000x')).body.code, 'MFA_INVALID');
  const code = totpAt(SECRET, currentStep());
  assert.equal((await login(code)).status, 200);
  assert.equal((await login(code)).body.code, 'MFA_INVALID');
  assert.equal((await login('abcde-12345')).status, 200);
  assert.equal((await login('ABCDE-12345')).body.code, 'MFA_INVALID');
});

test('one-time codes match the published RFC 6238 examples', () => {
  assert.equal(totpAt(SECRET, Math.floor(59 / 30)), '287082');
  assert.equal(totpAt(SECRET, Math.floor(1111111109 / 30)), '081804');
  assert.equal(totpAt(SECRET, Math.floor(20000000000 / 30)), '353130');
  assert.equal(matchTotp(SECRET, totpAt(SECRET, currentStep() - 5)), null);
  assert.equal(decryptSecret(encryptSecret(SECRET)), SECRET);
});

test('AUTH-2: a new mobile number needs the code sent to that number', async (t) => {
  const { user, auth } = useUser(t);
  t.mock.method(User, 'findOne', async () => null);
  let proof = null;
  t.mock.method(OtpVerification, 'findOne', async (query) => {
    assert.deepEqual(query, { mobileNumber: '9123456780', purpose: 'profile_phone' });
    return proof;
  });
  t.mock.method(OtpVerification, 'deleteOne', async () => ({}));
  const save = (verificationToken) =>
    from(request(app).put('/api/users/profile'))
      .set('Authorization', auth)
      .send({ name: 'A', mobileNumber: '9123456780', currentPassword: PASSWORD, verificationToken });

  assert.equal((await save()).body.code, 'PHONE_NOT_VERIFIED');
  proof = { _id: 1, verifiedTokenHash: sha256Hex('good'), expiresAt: new Date(Date.now() + 60000) };
  assert.equal((await save('forged')).body.code, 'PHONE_NOT_VERIFIED');
  assert.equal(user.mobileNumber, '9876543210');
  assert.equal((await save('good')).status, 200);
  assert.equal(user.mobileNumber, '9123456780');
});

test('AUTH-4: replies never reveal whether an account exists or is suspended', async (t) => {
  const login = (password) =>
    from(request(app).post('/api/users/login')).send({ adharNumber: '9000000001', password });
  t.mock.method(User, 'findOne', () => ({ select: async () => null }));
  const unknown = await login('nope');
  useUser(t, { isSuspended: true });
  const wrong = await login('nope');
  assert.equal(unknown.status, 401);
  assert.equal(wrong.status, 401);
  assert.equal(unknown.body.message, wrong.body.message);
  assert.equal((await login(PASSWORD)).status, 403);

  const reset = () =>
    from(request(app).post('/api/users/send-otp')).send({ mobileNumber: '9000000002', purpose: 'reset_password' });
  t.mock.method(User, 'exists', async () => null);
  const notRegistered = await reset();
  t.mock.method(User, 'exists', async () => ({ _id: 1 }));
  t.mock.method(OtpVerification, 'findOneAndUpdate', async () => ({}));
  t.mock.method(OtpVerification, 'deleteOne', async () => ({}));
  const registered = await reset();
  assert.equal(notRegistered.status, 200);
  assert.deepEqual(registered.body, notRegistered.body);
});

test('AUTH-4: failed sign-ins slow down the guesser, not the owner', async (t) => {
  useUser(t);
  const login = (address, password) =>
    request(app).post('/api/users/login').set('X-Forwarded-For', address).send({ adharNumber: '9000000003', password });
  for (let i = 0; i < 5; i += 1) assert.equal((await login('198.51.100.1', 'bad')).status, 401);
  assert.equal((await login('198.51.100.1', PASSWORD)).status, 429);
  assert.equal((await login('198.51.100.2', PASSWORD)).status, 200);
});

test('AUTH-5: signing out ends that session on the server', async (t) => {
  const { auth } = useUser(t);
  const me = () => request(app).get('/api/users/me').set('Authorization', auth);
  assert.equal((await me()).status, 200);
  assert.equal((await request(app).post('/api/users/logout').set('Authorization', auth)).status, 200);
  assert.equal((await me()).status, 401);
});

test('SEC-2: production refuses missing, short, shared or example secrets', () => {
  const start = (env) =>
    spawnSync(process.execPath, ['-e', "require('./config/env').validateEnv()"], {
      cwd: path.join(__dirname, '..'),
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        MONGO_URI: 'mongodb://db/x',
        CORS_ORIGINS: 'https://example.org',
        JWT_SECRET: 'a'.repeat(40),
        AADHAAR_HMAC_SECRET: 'b'.repeat(40),
        ...env,
      },
    });
  assert.equal(start({}).status, 0);
  for (const bad of ['', 'short', 'a'.repeat(40), 'replace-with-distinct-32-plus-char-hmac-secret']) {
    const run = start({ AADHAAR_HMAC_SECRET: bad });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /AADHAAR_HMAC_SECRET/);
  }
});

test('SEC-4: codes per phone number are limited each day', async (t) => {
  t.mock.method(OtpVerification, 'findOneAndUpdate', async () => ({}));
  t.mock.method(OtpVerification, 'deleteOne', async () => ({}));
  const send = () => from(request(app).post('/api/users/send-otp')).send({ mobileNumber: '9000000004' });
  for (let i = 0; i < 8; i += 1) assert.equal((await send()).status, 503); // SMS is not configured in tests
  assert.equal((await send()).status, 429);
});

test('SEC-4: the bot check is required once it is configured', async (t) => {
  process.env.TURNSTILE_SECRET_KEY = 'configured';
  t.after(() => delete process.env.TURNSTILE_SECRET_KEY);
  const res = await from(request(app).post('/api/users/send-otp')).send({ mobileNumber: '9000000005' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'CAPTCHA_FAILED');
});

test('SEC-4: the chat assistant limits messages per visitor', async () => {
  const server = http.createServer();
  const io = createSocketServer(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const client = connect(`http://127.0.0.1:${server.address().port}`, { transports: ['websocket'] });
  try {
    const limited = new Promise((resolve) => client.on('chatbot_response', (reply) => resolve(reply.text)));
    client.emit('chatbot_query', null); // Malformed messages are ignored
    for (let i = 0; i < 16; i += 1) client.emit('chatbot_query', { query: 'hello' });
    assert.match(await limited, /too quickly/);
  } finally {
    client.disconnect();
    await io.close();
  }
  const handshake = { address: '10.0.0.1', headers: { 'x-forwarded-for': '1.2.3.4, 198.51.100.7' } };
  assert.equal(clientAddress(handshake), '198.51.100.7');
});

test('API-5 and SEC-5: other files get a clear 400, and photo location data is removed', async (t) => {
  const { auth } = useUser(t);
  t.mock.method(Counter, 'nextSequence', async () => 1);
  t.mock.method(Complaint, 'create', async (doc) => doc);
  const send = (file, name, type) =>
    request(app)
      .post('/api/complaints')
      .set('Authorization', auth)
      .field('address', 'Station Road')
      .field('category', 'Road')
      .attach('image', file, { filename: name, contentType: type });

  const webp = await send(Buffer.from('RIFF'), 'photo.webp', 'image/webp');
  assert.equal(webp.status, 400);
  assert.match(webp.body.message, /Allowed extensions/);
  const broken = await send(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(99)]), 'a.jpg', 'image/jpeg');
  assert.equal(broken.status, 400);

  const photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#888' } })
    .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '15/1 21/1 0/1' } })
    .jpeg()
    .toBuffer();
  assert.ok((await sharp(photo).metadata()).exif);
  const res = await send(photo, 'photo.jpg', 'image/jpeg');
  assert.equal(res.status, 201);
  const stored = path.join(UPLOADS_DIR, path.basename(res.body.image));
  const meta = await sharp(fs.readFileSync(stored)).metadata();
  fs.unlinkSync(stored);
  assert.equal(meta.exif, undefined);
});

test('API-6: sending the same form twice returns the first report', async (t) => {
  const { auth } = useUser(t);
  const submissionId = '3f0c4a52-0f6b-4f7e-9a44-0c1f7d2b9e11';
  let saved = null;
  t.mock.method(Counter, 'nextSequence', async () => 1);
  t.mock.method(Complaint, 'findOne', async () => saved);
  const create = t.mock.method(Complaint, 'create', async (doc) => {
    saved = { ...doc, _id: 'first' };
    return saved;
  });
  const send = (id) =>
    request(app).post('/api/complaints').set('Authorization', auth).field({ address: 'Road 1', category: 'Road', description: 'Pothole', submissionId: id });
  const first = await send(submissionId);
  assert.equal(first.status, 201, first.body.message);
  const repeat = await send(submissionId);
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body._id, 'first');
  assert.equal(create.mock.callCount(), 1);
  assert.equal((await send('x')).status, 400);
});

test('OPS-2: audit entries cannot be changed, and a failed save does not break the request', async (t) => {
  await assert.rejects(AuditLog.deleteMany({}), /cannot be changed/);
  await assert.rejects(AuditLog.updateOne({}, { action: 'x' }), /cannot be changed/);
  t.mock.method(AuditLog, 'create', async () => {
    throw new Error('disk full');
  });
  await AuditLog.record({ action: 'TEST' });
});

test('registration needs consent, and query operators are removed', async () => {
  const res = await from(request(app).post('/api/users')).send({
    name: 'A',
    adharNumber: '123456789012',
    mobileNumber: '9876543210',
    password: PASSWORD,
    verificationToken: 'token',
  });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /privacy notice/);
  assert.deepEqual(stripUnsafeKeys({ status: { $ne: 'x' }, ok: '1' }), { status: {}, ok: '1' });
});

test('MON-2: public health shows only a status; details need an administrator', async (t) => {
  assert.deepEqual((await request(app).get('/health')).body, { status: 'degraded' });
  assert.equal((await request(app).get('/api/admin/system')).status, 401);
  const { auth } = useUser(t, { userType: 'admin' });
  const res = await request(app).get('/api/admin/system').set('Authorization', auth);
  assert.equal(res.body.database, 'disconnected');
});
