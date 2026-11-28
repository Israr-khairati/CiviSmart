# Deployment & Operations Runbook

This guide covers containerized deployment (`Docker`), manual Linux deployment, reverse proxy/TLS configuration, backups, key rotation, and rollback procedures.

---

## Environment Configuration

### Backend (`Gov/backend/.env`)

Reference template: [Gov/backend/.env.example](../Gov/backend/.env.example).

| Variable | Required in Prod | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | Set to `production` to enforce secret validation, masked `5xx` errors, and strict origin checks |
| `PORT` | No | `5005` | HTTP + Socket.IO listen port |
| `MONGO_URI` | Yes | — | MongoDB connection string (max pool `20`, `5s` server selection timeout) |
| `JWT_SECRET` | Yes | Dev fallback only | Minimum `32` characters (`env.js` aborts startup in prod if shorter) |
| `AADHAAR_HMAC_SECRET` | Yes | Falls back to `JWT_SECRET` | Distinct minimum `32`-character key for deterministic Aadhaar HMAC-SHA256 hashing |
| `CORS_ORIGINS` | Yes | Localhost in dev | Comma-separated allowed origins (no trailing slashes, no `*` in prod) |
| `COOKIE_SECURE` | Yes (HTTPS) | `false` | Set `true` behind HTTPS reverse proxy so `civismart_token` and `XSRF-TOKEN` use `Secure` flag |
| `ENABLE_PYTHON_WORKER` | No | `true` | Set `false` to run API-only container without spawning `python_worker.py` |
| `PYTHON_PATH` | No | `python` | Path to Python `3.11` binary inside your ML virtualenv |
| `PYTHON_TASK_TIMEOUT_MS` | No | `15000` | IPC timeout per ML/NLP task (`ms`) |
| `GEMINI_API_KEY` | Recommended | — | Google Gemini API key for Vision analysis and voice transcription |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model identifier |
| `TWILIO_ACCOUNT_SID` | Yes (OTP SMS) | — | Twilio Account SID for citizen OTP SMS |
| `TWILIO_AUTH_TOKEN` | Yes (OTP SMS) | — | Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | Yes (OTP SMS) | — | Twilio sender phone number |
| `GOOGLE_MAPS_API_KEY` | No | — | Optional server-side reverse geocoding key (falls back to OpenStreetMap Nominatim) |

### Frontend (`Gov/frontend/.env` / Docker Build Args)

Reference template: [Gov/frontend/.env.example](../Gov/frontend/.env.example).

| Variable | Build-Time / Runtime | Default | Description |
| --- | --- | --- | --- |
| `REACT_APP_API_URL` | Build-Time | `""` | Backend origin (leave empty when Nginx proxies `/api/` and `/socket.io/` on the same origin) |
| `REACT_APP_GOOGLE_MAPS_API_KEY` | Build-Time | `""` | Optional HTTP-referrer-restricted key for Google Maps Places autocomplete; OpenStreetMap fallback works with empty value |

---

## Containerized Deployment (`Docker`)

Production container definitions are provided in [Gov/backend/Dockerfile](../Gov/backend/Dockerfile) and [Gov/frontend/Dockerfile](../Gov/frontend/Dockerfile) (with reverse proxy routing in [Gov/frontend/nginx.conf](../Gov/frontend/nginx.conf)).

1. **Generate strong secrets and create the shared network & volumes**:
   ```bash
   openssl rand -hex 32   # use distinct >= 32-char secrets for JWT_SECRET and AADHAAR_HMAC_SECRET
   docker network create civismart-net
   docker volume create mongo_data
   docker volume create uploads_data
   ```
2. **Start MongoDB `7` (`mongo` hostname matching `nginx.conf` / backend)**:
   ```bash
   docker run -d --name mongo --network civismart-net --restart unless-stopped \
     -v mongo_data:/data/db mongo:7
   ```
3. **Build and run Backend (`backend:5005`)**:
   ```bash
   docker build -t civismart-backend:latest ./Gov/backend
   docker run -d --name backend --network civismart-net --restart unless-stopped \
     -v uploads_data:/app/uploads \
     -e NODE_ENV=production \
     -e PORT=5005 \
     -e MONGO_URI="mongodb://mongo:27017/civismart" \
     -e JWT_SECRET="<32+-char-random-secret>" \
     -e AADHAAR_HMAC_SECRET="<distinct-32+-char-random-secret>" \
     -e CORS_ORIGINS="https://your-domain.example" \
     -e COOKIE_SECURE="true" \
     -e ENABLE_PYTHON_WORKER="false" \
     civismart-backend:latest
   ```
4. **Build and run Frontend Nginx reverse proxy (port `80`)**:
   ```bash
   docker build -t civismart-frontend:latest --build-arg REACT_APP_API_URL="" ./Gov/frontend
   docker run -d --name frontend --network civismart-net --restart unless-stopped \
     -p 80:80 civismart-frontend:latest
   ```
5. **Terminate TLS in front of Nginx**:
   - Place a TLS reverse proxy / cloud load balancer (Caddy, Traefik, AWS ALB, Cloudflare) in front of `frontend:80` so all traffic arrives over HTTPS.
   - Preserve `X-Forwarded-For` and `X-Forwarded-Proto` headers (`Gov/frontend/nginx.conf` forwards both to `backend:5005`, and Express configures `trust proxy = 1`).
6. **Verify readiness**:
   ```bash
   curl -fsS https://your-domain.example/health
   # Expected HTTP 200: {"status":"ok","database":"connected","worker":{...},"uptimeSeconds":...}
   ```

---

## Manual / Bare-Metal Linux Deployment (With Python ML Worker)

The default `Gov/backend/Dockerfile` sets `ENABLE_PYTHON_WORKER=false` for lean Node deployment unless Python ML runtime dependencies are installed. To enable on-host CV/NLP workers (`authenticity_verifier.py`, `hf_classifier.py`, `local_nlp_service.py`, `unified_image_classifier.py`):

1. Install Python `3.11` and system OpenCV libraries, then create a virtualenv:
   ```bash
   python3.11 -m venv /opt/civismart/.venv
   source /opt/civismart/.venv/bin/activate
   pip install -r Gov/requirements.txt
   ```
2. Provide trained model weights (`*.keras`, `*.pkl`) inside `Gov/backend/` if overriding Hugging Face / fallback classification, and configure in `Gov/backend/.env`:
   ```dotenv
   ENABLE_PYTHON_WORKER=true
   PYTHON_PATH=/opt/civismart/.venv/bin/python
   ```
3. Build frontend with production env and serve via Nginx (or process manager like `systemd` / `pm2` for `node Gov/backend/index.js`).

---

## Backup & Disaster Recovery

Persistent state spans two volumes:
1. **MongoDB (`mongo_data`)**: Contains `users`, `complaints`, `otpverifications`, `counters`, and `auditlogs`.
2. **Uploaded Media (`uploads_data` / `Gov/backend/uploads/`)**: Contains citizen issue photographs and officer completion evidence.

### Recommended Schedule
- **Database**: Daily automated encrypted `mongodump --archive` (or managed MongoDB Atlas continuous snapshots) stored off-host in encrypted object storage (`RPO <= 24h`).
- **Media**: Daily incremental sync/snapshot of `/app/uploads` (`uploads_data`) off-host aligned with DB snapshot timestamps.
- **Restore Drill**: Test `mongorestore` + `/app/uploads` restoration into a staging environment before every major release and confirm `GET /api/complaints/media/:filename` renders historical images cleanly (`RTO <= 2h`).

---

## Monitoring, Key Rotation & Rollback

- **Health Monitoring**: Poll `GET /health` every `30s`. Any `503` indicates MongoDB disconnection; inspect `worker.running` and `worker.consecutiveCrashes` in the JSON payload.
- **Structured Logs & Correlation**: Aggregate container stdout JSON logs (`requestId`, `level`, `timestamp`) and filter `GET /api/admin/audit-logs` for `OFFICER_*`, `PASSWORD_*`, `COMPLAINT_*`, and `LOGIN_FAILED` events.
- **API Key & Secret Rotation**:
  - Rotate the Google Maps API key that existed in earlier Git history via Google Cloud Console and apply HTTP referrer restrictions before public launch.
  - Rotating `JWT_SECRET` invalidates existing cookie sessions immediately (users re-authenticate cleanly).
  - *Note*: `AADHAAR_HMAC_SECRET` is used for deterministic uniqueness lookups (`adharHash`); rotate only with a coordinated migration script or dual-key verification window.
- **Rollback**: Re-deploy the previous immutable Git tag / container image digest (`docker run` with previous image tag) and restore the matching MongoDB snapshot if schema-breaking changes occurred.
