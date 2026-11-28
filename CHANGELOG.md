# Changelog

All notable changes to **CiviSmart** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Documentation & Governance
- Added root [LICENSE](LICENSE) (`ISC`), [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- Added technical documentation under `docs/`: [ARCHITECTURE.md](docs/ARCHITECTURE.md), [API.md](docs/API.md), [DEPLOYMENT.md](docs/DEPLOYMENT.md), and [PRIVACY_AND_COMPLIANCE.md](docs/PRIVACY_AND_COMPLIANCE.md).
- Added GitHub PR and issue templates under [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) and `.github/ISSUE_TEMPLATE/`.
- Hid YAML automation and configuration files (`*.yml`, `*.yaml`) from version control via `.gitignore` and updated container deployment docs accordingly.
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
