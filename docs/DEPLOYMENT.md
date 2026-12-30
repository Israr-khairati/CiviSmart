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
| `AADHAAR_HMAC_SECRET` | Yes | — | Distinct minimum `32`-character key for deterministic Aadhaar HMAC-SHA256 hashing |
| `CORS_ORIGINS` | Yes | Localhost in dev | Comma-separated allowed origins (no trailing slashes, no `*` in prod) |
| `TRUST_PROXY_HOPS` | Yes | `1` | Number of reverse proxies in front of the backend: `1` for Nginx only, `2` for a TLS proxy + Nginx, `3` for Cloudflare + TLS proxy + Nginx. If it is too low, all visitors share one rate limit; if it is too high, visitors can forge their address |
| `COOKIE_SECURE` | Yes (HTTPS) | `false` | Set `true` behind HTTPS reverse proxy so `civismart_token` and `XSRF-TOKEN` use `Secure` flag |
| `ENABLE_PYTHON_WORKER` | No | `true` | Set `false` to run API-only container without spawning `python_worker.py` |
| `PYTHON_PATH` | No | `python` | Path to Python `3.11` binary inside your ML virtualenv |
| `PYTHON_TASK_TIMEOUT_MS` | No | `15000` | IPC timeout per ML/NLP task (`ms`) |
| `GEMINI_API_KEY` | Recommended | — | Google Gemini API key for Vision analysis and voice transcription |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model identifier |
| `TWILIO_ACCOUNT_SID` | Yes (OTP SMS) | — | Twilio Account SID for citizen OTP SMS |
| `TWILIO_AUTH_TOKEN` | Yes (OTP SMS) | — | Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | Yes (OTP SMS) | — | Twilio sender phone number |
| `SMS_DAILY_LIMIT_PER_NUMBER`, `SMS_DAILY_LIMIT` | No | `8`, `1000` | Codes sent per day, for one number and in total |
| `GEMINI_DAILY_LIMIT` | No | `1000` | Gemini requests per day |
| `TURNSTILE_SECRET_KEY` | Recommended | — | Bot check before codes are sent; the frontend needs the site key |
| `ALERT_WEBHOOK_URL` | Recommended | — | Slack or Discord webhook that receives failure alerts |
| `NOMINATIM_USER_AGENT` | Recommended | `CiviSmart/1.2` | Identifies your site to OpenStreetMap; add a contact address |
| `GOOGLE_MAPS_API_KEY` | No | — | Optional server-side reverse geocoding key (falls back to OpenStreetMap Nominatim) |

### Frontend (`Gov/frontend/.env` / Docker Build Args)

Reference template: [Gov/frontend/.env.example](../Gov/frontend/.env.example).

| Variable | Build-Time / Runtime | Default | Description |
| --- | --- | --- | --- |
| `REACT_APP_API_URL` | Build-Time | `""` | Backend origin (leave empty when Nginx proxies `/api/` and `/socket.io/` on the same origin) |
| `REACT_APP_SITE_URL` | Build-Time | `""` | Full public address, for the sitemap and link previews |
| `REACT_APP_OPERATOR_NAME`, `REACT_APP_GRIEVANCE_OFFICER`, `REACT_APP_GRIEVANCE_EMAIL` | Build-Time | `""` | Shown in the privacy notice |
| `REACT_APP_TURNSTILE_SITE_KEY` | Build-Time | `""` | Turnstile site key |

---

## Containerized Deployment (`Docker`)

[docker-compose.yml](../docker-compose.yml) runs MongoDB, the backend and Nginx. Only Nginx is reachable, and only from the same machine.

1. **Fill in the settings**: copy `.env.example` to `.env` in the project root. Create each secret separately with `openssl rand -hex 32`. Keep a copy of `AADHAAR_HMAC_SECRET` somewhere safe: without it nobody can sign in with an Aadhaar number.
2. **Start**:
   ```bash
   docker compose up -d --build --wait
   docker compose exec backend npm run migrate
   ```
   Run `migrate` after every update. It only applies what is new.
3. **Put a TLS proxy in front** of `127.0.0.1:8080` (Caddy, Traefik, a cloud load balancer). It must pass on `X-Forwarded-For` and `X-Forwarded-Proto`. Set `TRUST_PROXY_HOPS` to match the table above. To check the value, sign in from two networks and confirm that the audit log shows two different public addresses.
4. **Check**: `curl -fsS https://your-domain.example/health` returns `{"status":"ok"}`.
5. **Create the first administrator**:
   ```bash
   docker compose exec backend npm run create-admin
   ```
   At the first sign-in, this account must set up two-step sign-in. The command refuses to run if an administrator exists; add `-- --force` to create another.

MongoDB creates its users only when the `mongo_data` volume is empty. For an existing database without a password, create the user from [ops/mongo-init.js](../ops/mongo-init.js) by hand first. The backend's database user cannot change or delete audit entries.

The Python worker is off in this setup. Photos are checked by Gemini when `GEMINI_API_KEY` is set; otherwise they are accepted and marked for an officer.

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

### Making backups

`ops/backup.sh` saves both into one encrypted file and removes files older than 30 days (`BACKUP_KEEP_DAYS`). Run it every night with cron, on the Docker host:

```cron
15 2 * * * BACKUP_PASSPHRASE_FILE=/root/civismart-backup.key /opt/civismart/ops/backup.sh /var/backups/civismart || curl -fsS -X POST -H 'Content-Type: application/json' -d '{"text":"CiviSmart backup failed"}' "$ALERT_WEBHOOK_URL"
```

Copy the files to another place, and store the passphrase separately: without it a backup cannot be opened. Targets: lose at most 24 hours of data, restore within 2 hours.

### Restore drill

Do this in a test environment before launch and every three months, and write down the date, the file and how long it took:

```bash
BACKUP_PASSPHRASE_FILE=/root/civismart-backup.key ops/restore.sh /var/backups/civismart/<file> --replace
```

Then sign in and open a report photo.

---

## Monitoring, Key Rotation & Rollback

- **Health Monitoring**: Poll `GET /health` every `30s`. Any `503` means MongoDB is disconnected. Administrators see details at `GET /api/admin/system`. Use an uptime service outside your own server, and see [INCIDENTS.md](INCIDENTS.md).
- **Structured Logs & Correlation**: Aggregate container stdout JSON logs (`requestId`, `level`, `timestamp`) and filter `GET /api/admin/audit-logs` for `OFFICER_*`, `PASSWORD_*`, `COMPLAINT_*`, and `LOGIN_FAILED` events.
- **API Key & Secret Rotation**:
  - Rotate the Google Maps API key that existed in earlier Git history via Google Cloud Console and apply HTTP referrer restrictions before public launch.
  - Rotating `JWT_SECRET` invalidates existing cookie sessions immediately (users re-authenticate cleanly).
  - *Note*: `AADHAAR_HMAC_SECRET` is used for deterministic uniqueness lookups (`adharHash`); rotate only with a coordinated migration script or dual-key verification window.
- **Rollback**: Re-deploy the previous immutable Git tag / container image digest (`docker run` with previous image tag) and restore the matching MongoDB snapshot if schema-breaking changes occurred.
