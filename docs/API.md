# API & WebSocket Reference

- **Base URL**: `/` or `REACT_APP_API_URL` (for example `http://localhost:5005` in development or empty string behind same-origin Nginx proxy)
- **Authentication**: Cookie-based (`civismart_token` `HttpOnly; SameSite=Lax`) or `Authorization: Bearer <jwt>`
- **CSRF Protection**: Requests authenticated via the `civismart_token` cookie on `POST`, `PUT`, `PATCH`, and `DELETE` must include header `X-XSRF-TOKEN` matching cookie `XSRF-TOKEN` (call `GET /api/users/csrf` to initialize).
- **Error Response Format**:
  ```json
  {
    "message": "Human-readable error description",
    "code": "MACHINE_READABLE_CODE (only on some errors)",
    "requestId": "uuid-correlation-id"
  }
  ```

---

## Health & Diagnostics

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Service status metadata (`{ service, status }`) |
| `GET` | `/api/test` | Public | Lightweight liveness check (`200`) |
| `GET` | `/health` | Public | `{ status }`: `200` when MongoDB is connected, `503` when it is not |
| `GET` | `/api/admin/system` | `admin` | Database, Python worker and uptime details |
| `POST` | `/api/client-errors` | Public | `{ message, stack, path }` from a failed page; `20` per hour per address |

---

## Users & Authentication (`/api/users`)

Rate limits:
- **Auth routes** (`POST /`, `/login`, `/reset-password`): `20` requests per `15` minutes
- **OTP routes** (`/send-otp`, `/verify-otp`): `10` requests per `15` minutes (plus `45s` resend cooldown per mobile + purpose)

| Method | Path | Auth | Request Body / Query | Response / Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/users/csrf` | Public | — | Sets `XSRF-TOKEN` cookie and returns `{ csrfToken }` |
| `POST` | `/api/users/send-otp` | Public | `{ mobileNumber, purpose?, captchaToken? }` (`register` \| `reset_password` \| `profile_phone`) | Sends 6-digit SMS OTP (`10m` TTL); returns `503` if SMS unavailable |
| `POST` | `/api/users/verify-otp` | Public | `{ mobileNumber, otp, purpose? }` | Validates OTP (`<= 5` attempts; `429` if exceeded) -> `{ message, verificationToken }` |
| `POST` | `/api/users` | Public | `{ name, adharNumber, mobileNumber, password, verificationToken, consent: true }` | Requires valid `verificationToken` from `verify-otp` -> `201` serialized user + auth cookies |
| `POST` | `/api/users/login` | Public | `{ adharNumber, password, mfaCode? }` (12-digit Aadhaar or `citizenId`) | `200` user + auth cookies. `401` with code `MFA_REQUIRED` or `MFA_INVALID` when a second step is needed. `5` wrong passwords per account and address in `15` minutes, then `429` |
| `POST` | `/api/users/logout` | Optional Auth | `{ allDevices?: boolean }` | Revokes this session, or every session when `allDevices` is true |
| `POST` | `/api/users/reset-password` | Public | `{ adharNumber, mobileNumber, verificationToken, newPassword }` | Resets password, increments `tokenVersion`, clears cookies |
| `GET` | `/api/users/me` | `protect` | — | Returns current serialized user and refreshes `XSRF-TOKEN` |
| `PUT` | `/api/users/change-password` | `protect` | `{ currentPassword, newPassword }` | Updates password, revokes older `tokenVersion`, re-issues auth cookies |
| `PUT` | `/api/users/profile` | `protect` | `{ name?, mobileNumber?, currentPassword?, verificationToken? }` | A new number needs the password and a `profile_phone` token (`PHONE_NOT_VERIFIED` otherwise) |
| `POST` | `/api/users/mfa/setup` | `protect` | `{ password }` | `{ secret, qrCode }` |
| `POST` | `/api/users/mfa/enable` | `protect` | `{ code }` | `{ recoveryCodes, user }`; the codes are shown once |
| `POST` | `/api/users/mfa/disable` | `protect` | `{ password }` | Not for administrators |
| `GET` | `/api/users/me/export` | `protect` | — | Everything stored about the user, as JSON |
| `DELETE` | `/api/users/me` | `protect` | `{ password }` | Citizen/officer self-deletion (`admin` blocked `403`); deletes user, complaints, and disk media |

Accounts with a temporary password get `403 PASSWORD_CHANGE_REQUIRED`, and administrators without two-step sign-in get `403 MFA_SETUP_REQUIRED`, on everything except the routes that fix it.

---

## Address lookup (`/api/geocode`)

Signed-in users, `30` requests per minute.

| Method | Path | Response |
| --- | --- | --- |
| `GET` | `/api/geocode/search?q=` | `[{ label, latitude, longitude }]` |
| `GET` | `/api/geocode/reverse?lat=&lng=` | `{ address }` |

---

## Complaints (`/api/complaints`)

Rate limit on creation & voice upload routes: `30` requests per `15` minutes.

| Method | Path | Auth | Request Body / Query | Response / Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/complaints` | `protect` | `?page=1&limit=100&paginated=true` (`limit <= 200`) | Lists authenticated user's reports (or paginated object `{ items, counts, total, page, totalPages }`) |
| `POST` | `/api/complaints` | `protect` | `multipart/form-data`: `image` (`<= 5 MB` JPG/PNG), `address`, `latitude`, `longitude`, `category`, `description`, `reRaisedFrom`, `submissionId` (sending the same one again returns the first report) | Validates coordinates & magic bytes, verifies authenticity & priority -> `201` Complaint. `category` is required without a photo. If no image checker is available, the photo is accepted with `isVerified: false` |
| `POST` | `/api/complaints/voice-transcribe` | `protect` | `multipart/form-data`: `audio` (`<= 10 MB` `.mp3`/`.wav`/`.webm`/`.ogg`/`.m4a`) | Transcribes audio via Gemini, removes temp file in `finally` -> `{ transcription, category, summary }` |
| `GET` | `/api/complaints/public` | `protect` | — | Returns up to 5 sanitized locality summaries (`_id`, `complaintId`, `category`, `priority`, `status`, `area`, `createdAt`) |
| `GET` | `/api/complaints/media/:filename` | `protect` | Path param `filename` | Serves image bytes with `X-Content-Type-Options: nosniff` solely to owner, `admin`, or matching department `officer` |
| `GET` | `/api/complaints/admin/all` | `protect` + `officer` | `?startDate&endDate&status&category&priority&page&limit&paginated=true` | Officers forced to `req.user.department`; admins can filter across departments |
| `GET` | `/api/complaints/admin/map` | `protect` + `officer` | — | Up to 2000 reports with a map position |
| `GET` | `/api/complaints/hotspots` | `protect` + `officer` | — | Aggregates up to 500 unresolved complaints into `500m` radius clusters (`count >= 2`), scoped by department for officers |
| `PUT` | `/api/complaints/:id/status` | `protect` + `officer` | `multipart/form-data` or JSON: `status` (`Pending`/`In Progress`/`Resolved`), `priority` (`Low`/`Medium`/`High`), `resolvedImage` (required for `Resolved`) | Requires `canWrite` & `complaint.category === officer.department`; writes `AuditLog` & emits Socket.IO `notification` |
| `PUT` | `/api/complaints/:id/category` | `protect` + `admin` | `{ category }` | Moves a complaint to another department; writes a `COMPLAINT_REASSIGNED` audit entry |
| `POST` | `/api/complaints/:id/feedback` | `protect` | `{ rating (integer 1..5), comment? }` | Report owner only, once, after complaint reaches `Resolved` |
| `DELETE` | `/api/complaints/:id` | `protect` + `officer` | — | Requires `canDelete` & department match; deletes complaint, unlinks media, writes `AuditLog` |

---

## Administration (`/api/admin`)

All `/api/admin/*` routes require `protect` + `admin` role.

| Method | Path | Request Body / Query | Response / Notes |
| --- | --- | --- | --- |
| `GET` | `/api/admin/analytics` | — | Returns `{ summary, categoryStats, statusStats, recentComplaints }` |
| `GET` | `/api/admin/audit-logs` | `?page=1&limit=50` (`limit <= 200`) | Returns paginated immutable `{ items, total, page, totalPages }` |
| `POST` | `/api/admin/officers` | `{ name, adharNumber, mobileNumber, department, permissions? }` | Creates officer with `12`-char CSPRNG `generatedPassword` (`mustChangePassword: true`) & `AuditLog` |
| `GET` | `/api/admin/officers` | `?page=1&limit=100&paginated=true` | Returns officers with masked Aadhaar (`adharMasked`, `adharLast4`; never returns `password` or `adharHash`) |
| `PUT` | `/api/admin/officers/:id` | `{ name?, adharNumber?, mobileNumber?, department?, permissions? }` | Updates officer details/permissions & records `OFFICER_UPDATED` |
| `PUT` | `/api/admin/officers/:id/reset-password` | — | Issues new `12`-char `generatedPassword`, increments `tokenVersion`, sets `mustChangePassword: true` |
| `PUT` | `/api/admin/officers/:id/suspend` | `{ isSuspended?: boolean }` | Toggles/sets suspension, increments `tokenVersion` when suspended |
| `DELETE` | `/api/admin/officers/:id` | — | Removes officer account & writes `OFFICER_DELETED` |

---

## Socket.IO Events

- **Handshake**: Verified via `civismart_token` cookie (or `auth.token`). Suspended or revoked tokens do not attach a user session.
- **Client -> Server**:
  - `join`: Joins the authenticated socket to room `socket.data.user._id`.
  - `chatbot_query` (`{ query, context }`): Queries `handleChatQuery` using `socket.data.user._id` (up to `1000` chars `query`).
- **Server -> Client**:
  - `notification`: Real-time status updates emitted to `complaint.user.toString()` when an officer/admin updates a report.
  - `chatbot_chunk` (`{ text, interactionId, timestamp }`), `chatbot_response_complete` (`{ interactionId }`), and fallback `chatbot_response`.
