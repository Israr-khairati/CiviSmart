# Contributing to CiviSmart

Thank you for contributing to CiviSmart. Please follow these guidelines to keep the codebase reliable, accessible, and secure.

## Development Prerequisites

- **Node.js**: `22.x` LTS (matches production container images) and `npm`
- **MongoDB**: `7.x` local instance or Docker container
- **Python** *(optional for local ML worker)*: `3.11` with virtual environment for `Gov/requirements.txt`

## Getting Started

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/Israr-khairati/CiviSmart.git
   cd CiviSmart
   ```
2. Copy environment templates and configure local secrets:
   ```bash
   cp Gov/backend/.env.example Gov/backend/.env
   cp Gov/frontend/.env.example Gov/frontend/.env
   ```
   Set `ENABLE_PYTHON_WORKER=false` in `Gov/backend/.env` if running Node API development without Python ML models installed locally.
3. Install dependencies:
   ```bash
   cd Gov/backend && npm ci
   cd ../frontend && npm ci
   ```

## Branch & Commit Workflow

- Create focused branches off `main`:
  - `feat/<short-topic>` for new capabilities
  - `fix/<short-topic>` for bug or security fixes
  - `docs/<short-topic>` for documentation updates
- Write clear, imperative commit messages summarizing the problem solved rather than file names alone.
- Keep pull requests scoped to a single cohesive change and avoid committing `.env`, `node_modules/`, `build/`, `uploads/`, logs, or trained weight binaries (`.keras`, `.pkl`).

## Coding & Security Standards

- **Never log secrets or PII**: Use `Gov/backend/utils/logger.js` instead of raw `console.log` in server modules; never log passwords, OTPs, tokens, or Aadhaar identifiers.
- **Keep authorization server-side**: Enforce `protect`, role checks (`admin`/`officer`), `department` scoping, and `XSRF-TOKEN` cookie CSRF validation on every new endpoint.
- **No XSS sinks in React or Leaflet**: Construct DOM nodes with `.textContent` (never `innerHTML` or raw string concatenation on user fields).
- **Preserve i18n parity**: Any new UI copy added to `Gov/frontend/src/i18n/locales/en.json` should keep corresponding keys aligned across `hi.json` and `kn.json`.
- **Keep external env config clean**: Read backend URLs from `Gov/frontend/src/config/api.js` and environment variables rather than hardcoding URLs or API keys.

## Required Checks Before Opening a Pull Request

Run all verification checks locally before opening a pull request:

```bash
# 1. Backend lint and tests
cd Gov/backend
npm ci
npm run lint
npm test
npm audit --omit=dev

# 2. Frontend RTL tests and production bundle build
cd ../frontend
npm run lint
npm test
npm run build

# 3. Python syntax compilation (when Python 3.11 is available)
cd ../..
python -m py_compile Gov/backend/python_worker.py Gov/backend/authenticity_verifier.py Gov/backend/hf_classifier.py Gov/backend/local_nlp_service.py Gov/backend/unified_image_classifier.py
```

These checks do not run automatically, so run them before every push. One test needs a real MongoDB and is skipped without it: set `MONGO_TEST_URI` to a database whose name ends in `test`; **the test erases it**.

Add or update tests in `Gov/backend/tests/` and `Gov/frontend/src/__tests__/` whenever modifying security rules, API behavior, or UI components.
