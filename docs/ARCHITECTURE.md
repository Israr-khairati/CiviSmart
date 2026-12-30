# System Architecture

CiviSmart is organized as a modular full-stack web platform separating client presentation (`Gov/frontend`), API & real-time orchestration (`Gov/backend`), persistent data & local file storage (`MongoDB` + authenticated media volume), and a supervised Python ML/NLP inference worker (`Gov/backend/python_worker.py`).

For the high-level data flow diagram, see [Gov/project_dfd.md](../Gov/project_dfd.md).

---

## Component Overview

```mermaid
flowchart LR
  Browser["Citizen / Officer / Admin Browser<br/>React 19 SPA + Leaflet"] -->|"HTTPS / WSS<br/>HttpOnly Cookie + XSRF-TOKEN"| Nginx["Nginx Reverse Proxy<br/>Gov/frontend/nginx.conf"]
  Nginx -->|"/api/* & /socket.io/* & /health"| Api["Express 5 + Socket.IO Server<br/>Gov/backend/app.js & index.js"]
  Nginx -->|"Static Assets"| Spa["Code-Split React Build"]
  Api -->|"Mongoose (Pool: 20)"| Mongo[("MongoDB 7<br/>Users, Complaints, OTPs, Counters, AuditLogs")]
  Api -->|"Authorized Media Read/Write"| Disk[("Uploads Volume<br/>/app/uploads")]
  Api -->|"Line-Delimited JSON IPC (15s timeout)"| Py["Python ML/NLP Worker<br/>python_worker.py"]
  Api -->|"HTTPS REST"| External["Twilio SMS · Google Gemini · Nominatim / Google Maps"]
```

---

## Application Layers

### 1. Frontend (`Gov/frontend`)
- **Router & Code Splitting**: Configured in `src/index.jsx` using `React.lazy` + `Suspense` wrapped in `ErrorBoundary` across public, auth, role-based, legal, and 404 routes:
  - `/` (`LandingPage`)
  - `/login`, `/register` (`AuthPage`)
  - `/dashboard` (`CitizenDashboard`)
  - `/officer-dashboard` (`OfficerDashboard`)
  - `/admin-dashboard` (`AdminDashboard`)
  - `/admin-portal` (`AdminPortal`)
  - `/security` (`SecurityPage`: password, two-step sign-in, sessions)
  - `/privacy`, `/terms` (`LegalPage`)
  - `*` (`NotFoundPage`)
- **HTTP & Session Client**: `src/config/api.js` creates a shared Axios instance (`withCredentials: true`, `15s` timeout, `XSRF-TOKEN` -> `X-XSRF-TOKEN` header injection, `401` session-expiry redirect) configured via `REACT_APP_API_URL`. Local profile snapshots in `src/utils/storage.js` strip tokens and raw Aadhaar numbers.
- **Mapping & Internationalization**: Interactive maps use Leaflet + HTTPS OpenStreetMap/CARTO tile layers (`MapView.jsx` builds popup DOM nodes via `.textContent` to prevent Stored XSS; `MapPicker.jsx` looks addresses up through `/api/geocode`). Multilingual labels are synced across `en.json`, `hi.json`, and `kn.json` (`i18next`).

### 2. Backend API & Real-Time Server (`Gov/backend`)
- **HTTP Middleware Stack (`app.js`)**:
  1. `trust proxy` enabled for reverse-proxy client IP resolution.
  2. `helmet` security headers & Content Security Policy (`frameAncestors 'none'`, explicit external allowlists).
  3. Origin-allowlisted `cors` (`CORS_ORIGINS`, `credentials: true`; wildcard `*` rejected in production).
  4. `cookie-parser`, JSON/URL-encoded body parsers (`1mb` limit), and `requestContextAndSanitize` (`X-Request-Id` generation + recursive Mongo `$`/`.` operator key stripping).
  5. Baseline API rate limit (`600` requests / `15` min per IP on `/api`), tightened further on auth (`20 / 15m`), OTP (`10 / 15m`), and uploads (`30 / 15m`).
- **Authentication & Authorization (`middleware/authMiddleware.js`)**:
  - `protect` extracts JWTs from the `HttpOnly` `civismart_token` cookie (or `Bearer` header), enforces `X-XSRF-TOKEN` matching `XSRF-TOKEN` on cookie mutations, checks `user.isSuspended`, and validates `decoded.tv === user.tokenVersion`.
  - Role middleware (`officer`, `admin`) plus controller-level department ownership (`complaint.category === req.user.department`) and `permissions.{canRead,canWrite,canDelete}` restrict mutations and hotspot reads.
- **Socket.IO (`socket.js`)**:
  - Handshake middleware verifies `civismart_token` (or `auth.token`) against MongoDB `User` (`isSuspended`, `tokenVersion`).
  - Users can only join their own verified `socket.data.user._id` room; `chatbot_query` derives identity strictly from the verified socket session.

### 3. Data Persistence & Storage (`Gov/backend/models`)
| Collection / Model | Key Fields & Purpose | Indexes |
| --- | --- | --- |
| `User` | `name`, `adharHash` (HMAC-SHA256), `adharLast4`, `citizenId`, `mobileNumber`, `userType` (`citizen`/`officer`/`admin`), `department`, `permissions`, `tokenVersion`, `isSuspended`, `mustChangePassword`, `mfaEnabled`, `mfaSecret` (encrypted), `consentAt` | Unique `adharHash`, `citizenId`, `mobileNumber`; `{ userType: 1, department: 1 }` |
| `Complaint` | `user`, `complaintId`, `category`, `description`, `address`, `location.{latitude,longitude}`, `status`, `priority`, `image`, `resolvedImage`, `isVerified`, `isAuthentic`, `authenticityScore`, `isDuplicateOf`, `reRaisedFrom`, `feedback` | Unique `complaintId`; `{ user: 1, createdAt: -1 }`; `{ category: 1, status: 1, createdAt: -1 }`; `{ status: 1, createdAt: -1 }`; `{ location.latitude: 1, location.longitude: 1 }` |
| `OtpVerification` | `mobileNumber`, `purpose`, `otpHash`, `attempts`, `maxAttempts`, `verifiedTokenHash`, `lastSentAt`, `expiresAt` | Unique `{ mobileNumber: 1, purpose: 1 }`; TTL expiry on `expiresAt` (`expires: 0`) |
| `Counter` | `_id` (e.g., `citizen_2026`, `complaint_2026`), `seq` (atomic `$inc` ID generator) | Primary `_id` |
| `AuditLog` | `actorId`, `actorRole`, `action`, `targetType`, `targetId`, `details`, `ipAddress`, `requestId` | `{ createdAt: -1 }`; `{ actorId: 1, createdAt: -1 }`; `{ action: 1, createdAt: -1 }` |
| `Quota` | Counters for sign-in, SMS and AI limits, shared by all servers | TTL expiry |
| `RevokedSession` | Sessions ended before their one-hour expiry | TTL expiry |

`npm run migrate` applies the files in `migrations/` that have not run yet.

### 4. Python ML/NLP Worker IPC (`utils/pythonManager.js` <-> `python_worker.py`)
- Spawned as a child process with argument array (`spawn(PYTHON_PATH, [scriptPath])`) when `ENABLE_PYTHON_WORKER !== 'false'`.
- Communicates over line-delimited JSON on `stdin`/`stdout`; Python diagnostic logs route exclusively to `stderr` so IPC frames remain valid.
- Per-task timeout (`PYTHON_TASK_TIMEOUT_MS`, default `15000ms`), pending request draining on unexpected exit/error, and crash-loop protection (`MAX_CONSECUTIVE_CRASHES = 5`).
- Supports `Water Supply`, `Road`, `Electricity`, `Garbage`, `Sewage`, and `Other Issue` classification, authenticity checking (`Pillow` bomb guard), and local chatbot intent classification, with graceful fallback if ML artifacts or Gemini are unavailable.
