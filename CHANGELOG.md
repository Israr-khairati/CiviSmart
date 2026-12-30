# Changelog

All notable changes to **CiviSmart** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

Planned as 1.2.0. **Before updating:** `AADHAAR_HMAC_SECRET` is now required in production. If it was never set, set it to your current `JWT_SECRET` value first and then give `JWT_SECRET` a new value; otherwise nobody can sign in. Run `npm run migrate` after updating. Administrators must set up two-step sign-in at their next sign-in.

### Changed
- New visual design with light and dark themes and motion.
- The frontend is built with Vite and tested with Vitest. The `REACT_APP_` settings keep their names.
- Lists, filters and counts come from the server, so staff reach every report, not only the newest 100.
- Address search goes through the backend and starts on request, as OpenStreetMap's rules require. The Google Maps key in the browser is gone.
- "Nearby reports" is now called "Recent reports in the city", which is what it shows.

### Security
- Two-step sign-in, required for administrators. Temporary passwords must be replaced at first sign-in.
- A new mobile number must be confirmed with a code.
- Signing out ends the session on the server and closes live connections.
- Password resets no longer reveal which numbers are registered, and strangers can no longer lock an account.
- Daily limits for SMS and AI requests, a limit for the chat, and an optional bot check.
- Photos are re-encoded on upload, which removes location data.
- Content Security Policy, HSTS and Permissions-Policy on all pages. The database needs a password, and its user cannot change audit entries.

### Fixed
- Newest-first lists use an index instead of sorting every report.
- Sending a form twice creates one report. Wrong file types get a clear message.
- Dialogs keep keyboard focus, close on Escape and return focus.
- Resident pages are fully translated into Hindi and Kannada.
- Photo reports are no longer rejected when the Python worker or Gemini is unavailable. They are accepted and marked for an officer to check; photos that fail a check are still rejected.
- Residents now choose the type of issue, so reports without a photo reach a department. Their choice is kept over the image checks.
- Rate limits and audit logs use the visitor's own address behind several proxies (`TRUST_PROXY_HOPS`).

### Added
- Voice input, data download, consent at sign-up, and a complete privacy notice.
- Docker Compose, encrypted backup and restore scripts, failure alerts, database migrations, and an [incident guide](docs/INCIDENTS.md).
- Administrators can move a report to another department (`PUT /api/complaints/:id/category`).
- `npm run create-admin` creates the first administrator.

### Documentation & Governance
- Added root [LICENSE](LICENSE) (`ISC`), [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- Added technical documentation under `docs/`: [ARCHITECTURE.md](docs/ARCHITECTURE.md), [API.md](docs/API.md), [DEPLOYMENT.md](docs/DEPLOYMENT.md), and [PRIVACY_AND_COMPLIANCE.md](docs/PRIVACY_AND_COMPLIANCE.md).
- Added GitHub PR and issue templates under [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) and `.github/ISSUE_TEMPLATE/`.
- Expanded [README.md](README.md) with licensing details, directory map, security summary, API/architecture links, and setup runbooks.

---

## [1.1.0] — Production Hardening Release

### Security & Authentication
- Replaced plaintext Aadhaar storage with keyed HMAC-SHA256 digests (`adharHash`) and `adharLast4`.
- Migrated browser auth from `localStorage` tokens to `HttpOnly` JWT cookies (`civismart_token`) + `XSRF-TOKEN` double-submit CSRF verification with `tokenVersion` revocation.
- Enforced server-side single-use OTP verification tokens (`OtpVerification`), `crypto.randomInt` OTP/password generation, 5-attempt caps, and login lockout protection.
- Removed plaintext password, Aadhaar, and OTP console logging; added structured redacting JSON logger (`utils/logger.js`).
- Added `helmet` CSP headers, strict origin-allowlisted CORS, layered `express-rate-limit` rules, and recursive NoSQL operator key sanitization.
- Restricted `GET /api/complaints/public` behind authentication (sanitized non-PII locality projection) and moved uploads behind authorized `GET /api/complaints/media/:filename`.
- Enforced officer department ownership checks across status updates, deletions, and hotspot queries, plus Socket.IO cookie JWT authentication.
- Fixed Stored XSS in Leaflet popups (`MapView.js`) using programmatic `.textContent` DOM nodes and removed hardcoded Maps API key / `localhost:5005` URLs and silent `ipapi.co` IP geolocation lookups.

### Reliability, AI/ML & Database
- Added atomic `Counter` ID generation, `Number.isFinite` coordinate guards, compound Mongo indexes, pagination, and immutable `AuditLog` tracking.
- Bounded Multer uploads (`5 MB` images, `10 MB` audio), separated `uploadAudio` for `/voice-transcribe`, and added magic-byte verification and `finally` error cleanup.
- Fixed `python_worker.py` `id` error propagation, routed `unified_image_classifier.py` debug output to `stderr`, added `'Water Supply'` ML support, added `PythonManager` `15s` timeouts & crash draining, added decompression bomb guards in `authenticity_verifier.py`, and rewrote `Gov/requirements.txt` with pinned Python dependencies.

### UX, Accessibility, CI/CD & DevOps
- Added forgot/reset password, Resend OTP cooldown, profile password change, and account deletion (`DELETE /api/users/me`).
- Added `ErrorBoundary`, `*` 404 route (`NotFoundPage`), `/privacy` & `/terms` pages (`LegalPage`), `ConfirmModal`, `React.lazy` splitting, `--focus-ring` token, and label/keyboard fixes.
- Added backend `node:test` + Supertest suite (`18` tests), frontend RTL tests (`8` tests), Dockerfiles, `nginx.conf`, `docker-compose.yml`, GitHub Actions CI (`.github/workflows/ci.yml`), `.env.example` templates, and initial project documentation.
