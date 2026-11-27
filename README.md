# CiviSmart — Municipal Issue Reporting & Dispatch

CiviSmart is a full-stack civic grievance reporting, verification, and public works dispatch platform connecting residents, department officers, and municipal administrators.

## Architecture

- **Frontend (`Gov/frontend/`)**: React 19 SPA with route-level code splitting, multi-language support (`en`, `hi`, `kn`), interactive OpenStreetMap/Leaflet mapping (`MapPicker`, `MapView`), and real-time Socket.IO notifications/assistance (`Chatbot`).
- **Backend API (`Gov/backend/`)**: Express 5 + Socket.IO REST & WebSocket server with `helmet` security headers, origin-allowlisted CORS, rate limiting, `HttpOnly` cookie sessions with CSRF double-submit verification, cryptographic Aadhaar HMAC hashing, magic-byte file upload validation, immutable audit logging (`AuditLog`), and MongoDB/Mongoose persistence.
- **ML/NLP Worker (`Gov/backend/python_worker.py`)**: Persistent Python worker running image authenticity verification (`authenticity_verifier.py`), civic image classification (`hf_classifier.py`, `unified_image_classifier.py`), and local NLP intent routing (`local_nlp_service.py`) with Google Gemini fallback (`utils/aiPriority.js`).

## Local Setup

### 1. Environment Variables
Copy the example templates and populate secrets:
```bash
cp Gov/backend/.env.example Gov/backend/.env
cp Gov/frontend/.env.example Gov/frontend/.env
```
Required in production: `MONGO_URI`, `JWT_SECRET` (>= 32 chars), `AADHAAR_HMAC_SECRET` (>= 32 chars), and `CORS_ORIGINS` (explicit allowed origins, no `*`).

### 2. Backend
```bash
cd Gov/backend
npm install
npm test
npm run dev
```

### 3. Python ML/NLP Runtime (Optional if `ENABLE_PYTHON_WORKER=false`)
```bash
python -m venv .venv
# Activate venv, then:
pip install -r Gov/requirements.txt
```

### 4. Frontend
```bash
cd Gov/frontend
npm install
CI=true npm test -- --watchAll=false
npm start
```

## Testing & Build Verification
- **Backend unit & integration tests**: `cd Gov/backend && npm test`
- **Frontend tests**: `cd Gov/frontend && CI=true npm test -- --watchAll=false`
- **Production bundle**: `cd Gov/frontend && npm run build`

## Container Deployment
Build and run MongoDB, API, and Nginx frontend reverse proxy:
```bash
JWT_SECRET=<32+-char-secret> AADHAAR_HMAC_SECRET=<32+-char-secret> docker compose up --build -d
```
Ensure `COOKIE_SECURE=true` and TLS termination are enabled at your load balancer or reverse proxy before serving traffic over HTTPS.

## Security Controls
- Passwords and OTPs are never logged (`utils/logger.js` redacts sensitive keys and 12-digit patterns).
- Aadhaar identifiers are stored as keyed HMAC-SHA256 digests (`adharHash`) plus `adharLast4`; full 12-digit values are never stored for new accounts or returned in API responses.
- Registration (`POST /api/users`) and password reset (`POST /api/users/reset-password`) require a single-use `verificationToken` issued by server-side OTP verification (`OtpVerification` TTL store, max 5 attempts).
- Session JWTs use `HttpOnly; SameSite=Lax` cookies (`civismart_token`) with `XSRF-TOKEN` verification, account lockout after 5 failed logins, and `tokenVersion` revocation on password changes/suspensions.
- Uploaded evidence is bounded (`5 MB` images / `10 MB` audio), verified by magic-byte file headers, and served exclusively via authorized `/api/complaints/media/:filename`.
- Officers are strictly restricted to their assigned `department` across reads, status updates, deletions, and hotspot analytics.

## Operations, Backups & Recovery
- **Health endpoint**: `GET /health` returns HTTP `200` only when MongoDB is connected and reports worker readiness (`503` when degraded).
- **Audit logs**: Admin/officer mutations, deletions, logins, and password changes are persisted in `auditlogs` (`GET /api/admin/audit-logs`).
- **Backups**: Schedule automated encrypted `mongodump` snapshots of `mongo_data` and object/volume snapshots of `/app/uploads` (`uploads_data`) off-host, and test restoration into a staging environment prior to every major release.
- **Rollback**: Re-deploy the previous immutable container image/Git tag and restore the corresponding MongoDB snapshot if schema-breaking changes occur.
