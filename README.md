# CiviSmart — Municipal Issue Reporting & Dispatch

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)

CiviSmart is a full-stack civic grievance intake, automated verification, and public works dispatch platform connecting residents, municipal department officers, and system administrators.

---

## Table of Contents

- [Capabilities & Portals](#capabilities--portals)
- [Architecture Overview](#architecture-overview)
- [Repository Structure](#repository-structure)
- [Quick Start (Local Development)](#quick-start-local-development)
- [Container Deployment (Docker)](#container-deployment-docker)
- [Testing & Verification](#testing--verification)
- [Security & Privacy Controls](#security--privacy-controls)
- [Documentation](#documentation)
- [Contributing & License](#contributing--license)

---

## Capabilities & Portals

- **Resident Portal (`/dashboard`)**: Submit civic issues across **Road**, **Electricity**, **Garbage**, **Sewage**, **Water Supply**, and **Other Issue** categories with photo evidence, optional voice input, live status alerts, map pinning, re-raise workflows for unresolved repairs, resolution feedback ratings, data download, and self-service account deletion (`DELETE /api/users/me`).
- **Department Officer Portal (`/officer-dashboard`)**: Department-scoped complaint queues, date/status/priority filters, `500m` geospatial hotspot clustering, status transitions (`Pending` -> `In Progress` -> `Resolved` requiring completion photo evidence), and real-time citizen notifications.
- **Administrator Workspace (`/admin-dashboard`, `/admin-portal`)**: Cross-department analytics, complaint management, officer provisioning with `12`-character CSPRNG temporary passwords, role permission toggles (`canRead`, `canWrite`, `canDelete`), account suspend/activate controls, password resets, and immutable [AuditLog](Gov/backend/models/AuditLog.js) inspection.
- **Public & Legal Pages**: Accessible landing showcase (`/`), OTP-verified citizen registration/login/reset (`/login`, `/register`), Privacy Policy (`/privacy`), Terms of Service (`/terms`), and custom 404 recovery (`*`).

---

## Architecture Overview

- **Frontend (`Gov/frontend/`)**: React 19 SPA (Vite) with route-level `React.lazy` splitting, `ErrorBoundary`, multilingual localization (`en`, `hi`, `kn`), Leaflet interactive mapping ([MapView.jsx](Gov/frontend/src/components/MapView.jsx), [MapPicker.jsx](Gov/frontend/src/components/MapPicker.jsx)), and real-time Socket.IO [Chatbot](Gov/frontend/src/components/Chatbot.jsx).
- **Backend API (`Gov/backend/`)**: Node 22 + Express 5 + Socket.IO server ([app.js](Gov/backend/app.js), [index.js](Gov/backend/index.js)) with Helmet CSP, strict CORS allowlists, layered rate limiting, `HttpOnly` cookie JWTs + CSRF double-submit verification, HMAC Aadhaar hashing, magic-byte file checks, and MongoDB/Mongoose persistence.
- **ML/NLP Worker (`Gov/backend/python_worker.py`)**: Persistent Python `3.11` child process handling image authenticity detection ([authenticity_verifier.py](Gov/backend/authenticity_verifier.py)), classification ([hf_classifier.py](Gov/backend/hf_classifier.py), [unified_image_classifier.py](Gov/backend/unified_image_classifier.py)), and local intent classification ([local_nlp_service.py](Gov/backend/local_nlp_service.py)) with Gemini Vision/Transcription support ([aiPriority.js](Gov/backend/utils/aiPriority.js)).

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [Gov/project_dfd.md](Gov/project_dfd.md) for diagrams and schemas.

---

## Repository Structure

```text
CiviSmart/
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md      # Standard PR verification checklist
│   └── ISSUE_TEMPLATE/               # Bug report and feature request templates
├── docs/
│   ├── ARCHITECTURE.md               # System components, Mongo schemas, and Python IPC
│   ├── API.md                        # REST API and Socket.IO reference
│   ├── DEPLOYMENT.md                 # Docker containers, TLS, backups, rotation, and rollback
│   ├── PRIVACY_AND_COMPLIANCE.md     # PII minimization, third-party services, erasure flow
│   └── INCIDENTS.md                  # What to do when something fails
├── ops/                              # Backup, restore and database setup
├── docker-compose.yml                # Production stack
├── Gov/
│   ├── backend/                      # Express 5 API, Mongoose models, Python ML workers & tests
│   │   ├── .env.example              # Backend environment template
│   │   ├── Dockerfile                # Production Node 22 Alpine container
│   │   └── tests/                    # Backend integration and security unit tests
│   ├── frontend/                     # React 19 SPA, Nginx config & RTL tests
│   │   ├── .env.example              # Frontend environment template
│   │   ├── Dockerfile                # Multi-stage React build + Nginx 1.27 Alpine container
│   │   └── nginx.conf                # Reverse proxy (/api, /socket.io, /health, SPA fallback)
│   ├── project_dfd.md                # Level 1 Data Flow Diagram
│   ├── requirements.txt              # Pinned Python 3.11 ML/NLP dependencies
│   └── start_project.bat             # Windows local development launcher
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE                           # ISC License
├── README.md
└── SECURITY.md                       # Vulnerability disclosure policy & implemented controls
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js `22.x`** and **npm**
- **MongoDB `7.x`** running locally (or Docker)
- **Python `3.11`** *(optional; set `ENABLE_PYTHON_WORKER=false` to run API-only without ML dependencies)*

### 1. Configure Environment Variables

```bash
cp Gov/backend/.env.example Gov/backend/.env
cp Gov/frontend/.env.example Gov/frontend/.env
```

In production (`NODE_ENV=production`), `MONGO_URI`, `JWT_SECRET` (`>= 32` chars), `AADHAAR_HMAC_SECRET` (`>= 32` chars), and `CORS_ORIGINS` (explicit allowed origins, never `*`) are mandatory.

### 2. Install & Run Backend

```bash
cd Gov/backend
npm ci
npm test
npm run dev
```

Create the first administrator once MongoDB is running, then use that account to add officers:

```bash
npm run create-admin
```

### 3. Optional Python ML/NLP Runtime

```bash
python -m venv .venv
# Activate .venv, then:
pip install -r Gov/requirements.txt
```

### 4. Install & Run Frontend

```bash
cd Gov/frontend
npm ci
npm test
npm start
```

---

## Container Deployment (Docker)

Copy `.env.example` to `.env`, fill it in, and run `docker compose up -d --build --wait`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for container commands, TLS setup, backups, key rotation, and rollback runbooks.

---

## Testing & Verification

Run the full verification suite before every release or pull request:

```bash
# Backend lint, tests and dependency audit
cd Gov/backend && npm run lint && npm test && npm audit --omit=dev

# Frontend lint, tests and production build
cd Gov/frontend && npm run lint && npm test && npm run build

# Python syntax verification
python -m py_compile Gov/backend/python_worker.py Gov/backend/authenticity_verifier.py Gov/backend/hf_classifier.py Gov/backend/local_nlp_service.py Gov/backend/unified_image_classifier.py
```

---

## Security & Privacy Controls

- **Zero secret/PII logging**: [logger.js](Gov/backend/utils/logger.js) redacts passwords, OTPs, tokens, cookies, Aadhaar hashes, and 12-digit numeric patterns.
- **Tokenized Aadhaar storage**: Stored as keyed HMAC-SHA256 digest (`adharHash`) + `adharLast4` via [crypto.js](Gov/backend/utils/crypto.js); never persisted in plaintext on new accounts.
- **Session & CSRF protection**: `HttpOnly; SameSite=Lax` JWT cookies paired with `XSRF-TOKEN` / `X-XSRF-TOKEN` double-submit validation, two-step sign-in for administrators, and `tokenVersion` revocation.
- **Validated & scoped access**: Single-use OTP proof tokens (`OtpVerification`), magic-byte image/audio upload verification (`5 MB` images / `10 MB` audio), authenticated media serving (`/api/complaints/media/:filename`), Socket.IO JWT handshakes, and strict officer department isolation.
- **XSS-safe mapping**: Leaflet marker popups render text via `document.createElement` + `.textContent` without raw HTML interpolation.

See [SECURITY.md](SECURITY.md) to report vulnerabilities privately and [docs/PRIVACY_AND_COMPLIANCE.md](docs/PRIVACY_AND_COMPLIANCE.md) for data-handling details.

---

## Documentation

| Document | Description |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture, Mongoose schemas & indexes, Socket.IO & Python IPC |
| [docs/API.md](docs/API.md) | Complete REST API endpoints, rate limits, error contract, Socket.IO events |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Environment reference, Docker containers, TLS, backups, rotation, rollback |
| [docs/PRIVACY_AND_COMPLIANCE.md](docs/PRIVACY_AND_COMPLIANCE.md) | Personal data inventory, third-party processors, retention & erasure |
| [docs/INCIDENTS.md](docs/INCIDENTS.md) | Alerts, first steps and who to contact when something fails |
| [Gov/project_dfd.md](Gov/project_dfd.md) | Level 1 Mermaid Data Flow Diagram |
| [SECURITY.md](SECURITY.md) | Responsible disclosure policy & security architecture |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution guidelines, conventions & pre-PR checklist |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Contributor Covenant Code of Conduct v2.1 |
| [CHANGELOG.md](CHANGELOG.md) | Version history and release notes |

---

## Contributing & License

Contributions are welcome via pull request; please review [CONTRIBUTING.md](CONTRIBUTING.md) and adhere to [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

Licensed under the [ISC License](LICENSE).
