# Security Policy

CiviSmart processes sensitive resident identity hashes, mobile numbers, geolocation coordinates, and photographic field evidence. Maintaining the confidentiality, integrity, and availability of resident and municipal staff data is a core priority.

## Supported Versions

| Version | Supported | Notes |
| --- | --- | --- |
| `1.2.x` | Yes | Current release |
| `< 1.2.0` | No | Upgrade to `1.2.0` or later |

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Please report suspected security flaws privately through **GitHub Security Advisories** (**Security -> Advisories -> Report a vulnerability** on the repository) or contact the repository maintainer directly via the profile listed in `Gov/backend/package.json`.

Include as much of the following as possible:
- Affected component, route, or file path
- Steps to reproduce or minimal proof-of-concept
- Potential impact (e.g., privilege escalation, data exposure, CSRF/XSS)
- Any suggested remediation

### Response Targets
- **Initial acknowledgment**: within 48 hours
- **Triage & severity assessment**: within 5 business days
- **Fix & coordinated disclosure**: prioritized immediately for `Critical`/`High` issues

## Implemented Security Controls

1. **Identity & Credential Protection**
   - Passwords hashed with `bcryptjs` (cost factor `12`).
   - Aadhaar identifiers are normalized and stored as keyed HMAC-SHA256 digests (`adharHash`) alongside `adharLast4` (`Gov/backend/utils/crypto.js`); raw 12-digit numbers are never logged or returned on API responses.
   - Structured JSON logging (`Gov/backend/utils/logger.js`) automatically redacts passwords, OTPs, authorization headers, cookies, tokens, Aadhaar digests, and 12-digit numeric patterns.
2. **Session, CSRF & Brute-Force Protection**
   - Browser sessions use `HttpOnly; SameSite=Lax` JWT cookies (`civismart_token`, `1h` expiry) paired with double-submit `XSRF-TOKEN` validation (`X-XSRF-TOKEN`) on state-changing cookie requests.
   - `tokenVersion` is incremented on password reset, password change, `allDevices` sign-out, and account suspension to invalidate active sessions immediately.
   - Administrators must use two-step sign-in (TOTP with recovery codes); everyone else can turn it on. Temporary passwords only allow choosing a new one.
   - Wrong passwords are limited per account and address (`5` in `15` minutes), so strangers cannot lock an account. Codes expire after `10` minutes, allow `5` attempts and work once.
   - Signing out revokes that session, and live connections close with it.
   - SMS has daily limits per number and in total, and an optional Turnstile bot check.
   - Express rate limiters restrict global API traffic (`600 / 15m`), auth (`20 / 15m`), OTP (`10 / 15m`), and complaint/voice uploads (`30 / 15m`).
3. **Authorization & Isolation**
   - Role checks (`citizen`, `officer`, `admin`) and officer `department` checks (`complaint.category === req.user.department`) are enforced server-side on reads, status updates, deletions, media downloads, and hotspot queries.
   - Socket.IO handshakes verify the session JWT cookie and bind room membership and chatbot complaint lookups strictly to `socket.data.user._id`.
   - Uploaded complaint media is served exclusively via authenticated ownership/department authorization at `GET /api/complaints/media/:filename` with `X-Content-Type-Options: nosniff`.
4. **Input, Upload & HTTP Hardening**
   - Helmet security headers and Content Security Policy (`frame-ancestors 'none'`, explicit external allowlists).
   - Strict CORS origin allowlist (`CORS_ORIGINS`; wildcard `*` disallowed in production).
   - Recursive sanitization stripping MongoDB `$` and `.` operator keys (`sanitizeMiddleware.js`).
   - Bounded file uploads (`5 MB` images, `10 MB` audio) verified by magic-byte file headers (`uploadMiddleware.js`), plus DOM `.textContent` rendering in Leaflet popups (`MapView.js`) to prevent Stored XSS.

## Pre-Production Operator Checklist

Before deploying CiviSmart to production, operators must:
- Set unique, cryptographically random `JWT_SECRET` and `AADHAAR_HMAC_SECRET` values (`>= 32` characters each).
- Rotate and HTTP-referrer-restrict any third-party API keys (`GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`, Twilio credentials).
- Terminate TLS (`HTTPS`) in front of Nginx/Express and configure `COOKIE_SECURE=true` and `CORS_ORIGINS=https://<your-domain>`.
- Restrict network access so MongoDB and the backend API are not exposed directly without firewall/reverse-proxy controls.
