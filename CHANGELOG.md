# Changelog

## 1.1.0 — Production Hardening Release
### Security & Authentication
- Replaced plaintext Aadhaar storage with keyed HMAC-SHA256 digests (`adharHash`) and `adharLast4`.
- Migrated browser auth from `localStorage` tokens to `HttpOnly` JWT cookies + `XSRF-TOKEN` CSRF verification with `tokenVersion` revocation.
- Enforced server-side OTP verification proofs (`OtpVerification`), `crypto.randomInt` OTPs, attempt limits, and login lockout protection.
- Removed plaintext password, Aadhaar, and OTP console logging; added structured redacting JSON logger.
- Added `helmet`, strict origin-allowlisted CORS, `express-rate-limit`, and NoSQL operator sanitization.
- Restricted `GET /api/complaints/public` (auth + non-PII locality projection) and moved uploads behind authorized `/api/complaints/media/:filename`.
- Enforced officer department ownership checks across status updates, deletions, and hotspot queries.
- Fixed stored XSS in Leaflet popups (`MapView.js`) using programmatic `.textContent` DOM nodes and removed hardcoded Maps API key / `localhost:5005` URLs.

### Reliability, AI/ML & Database
- Added atomic `Counter` ID generation, `NaN` coordinate guards, compound Mongo indexes, pagination, and `AuditLog` tracking.
- Bounded Multer uploads (`5 MB` images, `10 MB` audio), separated `uploadAudio` for `/voice-transcribe`, and added magic-byte verification and error cleanup.
- Fixed `python_worker.py` `id` error propagation, routed `unified_image_classifier.py` debug output to `stderr`, added `PythonManager` timeouts & crash draining, and replaced invalid `Gov/requirements.txt`.

### UX, Accessibility, CI/CD & Documentation
- Added forgot/reset password, Resend OTP, profile password change, and account deletion flows.
- Added `ErrorBoundary`, `*` 404 route, `/privacy` & `/terms` pages, `ConfirmModal`, `--focus-ring` token, and label/keyboard fixes.
- Added backend `node:test` + Supertest suite, frontend RTL tests, Dockerfiles, `docker-compose.yml`, GitHub Actions CI, `.env.example` templates, and `README.md`.
