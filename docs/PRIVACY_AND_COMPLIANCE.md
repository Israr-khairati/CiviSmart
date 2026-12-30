# Privacy & Data Protection Overview

This document summarizes personal data handling, third-party processors, consent boundaries, retention, and erasure workflows implemented in CiviSmart. User-facing notices are served at `/privacy` and `/terms` ([LegalPage.jsx](../Gov/frontend/src/pages/LegalPage.jsx)).

---

## 1. Personal Data Inventory & Minimization

| Data Element | Collection Context | Storage & Protection Control |
| --- | --- | --- |
| Full Name (`name`) | Citizen signup & officer provisioning | Stored on `User`; returned to authenticated owner and authorized complaint reviewers |
| Mobile Number (`mobileNumber`) | Citizen OTP signup & officer accounts | Stored on `User`; protected by server-side authentication (`GET /api/complaints/public` omits `mobileNumber` completely) |
| 12-Digit Aadhaar (`adharNumber`) | Citizen registration & officer creation | Converted via keyed HMAC-SHA256 (`adharHash`) + `adharLast4` (`utils/crypto.js`); raw 12-digit numbers are never stored on new accounts, never logged (`utils/logger.js` redacts 12-digit patterns), and masked in responses (`XXXX-XXXX-1234`) |
| Password (`password`) | Login / signup / password change | Hashed with `bcryptjs` (salt rounds `12`); omitted from `protect` user payloads and API serialization |
| Street Photographs & Completion Evidence | Complaint submission & officer resolution | Re-encoded on upload, which removes camera and location data (`<= 5 MB` JPG/PNG), stored under UUID filenames outside static public web root, served only via authorized `/api/complaints/media/:filename` |
| Audio Clips (`audio`) | Optional voice-to-text transcription | Magic-byte validated (`<= 10 MB`), processed transiently and deleted immediately in `finally` (`transcribeVoice`) |
| GPS Coordinates & Address | Complaint pin selection | Stored on `Complaint`; omitted from `GET /api/complaints/public` (which generalizes `area` only) |

---

## 2. Third-Party Services & Disclosures

| Provider | Purpose | Data Shared | Configuration Flag / Fallback |
| --- | --- | --- | --- |
| **Twilio SMS** | Deliver 6-digit OTP verification codes | `+91` mobile number + one-time OTP | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` |
| **Google Gemini** | Image priority analysis and voice complaint transcription | Complaint photo or transient voice audio | `GEMINI_API_KEY`; falls back locally when unset |
| **OpenStreetMap Nominatim** | Address search & reverse geocoding | Latitude/longitude or typed street query | Default geocoder with `3.5s` timeout |
| **Google Maps** | Optional reverse geocoding from the server | Latitude/longitude | Enabled only if `GOOGLE_MAPS_API_KEY` is configured |
| **Cloudflare Turnstile** | Optional bot check before codes are sent | IP address and browser signals | `TURNSTILE_SECRET_KEY`, `REACT_APP_TURNSTILE_SITE_KEY` |
| **OpenStreetMap / CARTO tiles, Google Fonts** | Map pictures and fonts | IP address of the visitor | Loaded by the browser |
| **Hugging Face Hub** | Optional CLIP/DistilBERT model weights on ML worker startup | Model downloads inside Python worker | Runs only when `ENABLE_PYTHON_WORKER=true` |

> [!NOTE]
> CiviSmart does **not** perform silent third-party IP geolocation lookups (`ipapi.co` was removed). Citizens explicitly choose browser GPS (`navigator.geolocation`), street search, or direct map pin placement.

---

## 3. Consent, Security & Erasure

- **Transparency**: Privacy Policy (`/privacy`) and Terms of Service (`/terms`) are linked on the landing footer and auth pages. Registration requires consent, stored as `consentAt`. Search engines are told not to index `/dashboard`, `/officer-dashboard`, `/admin-dashboard`, or `/admin-portal`.
- **Self-Service Account Deletion**: Citizens and non-admin staff can permanently delete their account from the **Profile** tab in `CitizenDashboard`, triggering `DELETE /api/users/me` with password confirmation. The backend unlinks all associated uploaded and resolution photographs from disk, removes the user's complaints and user record, clears auth cookies, and logs an `ACCOUNT_DELETED` audit event.
- **Data download**: `GET /api/users/me/export`, in the resident's profile.
- **Notice details**: set `REACT_APP_OPERATOR_NAME`, `REACT_APP_GRIEVANCE_OFFICER` and `REACT_APP_GRIEVANCE_EMAIL`. Until then the notice shows placeholders.
- **Pre-Launch Operator Legal Check**: Municipal operators deploying CiviSmart in production should review local statutory data-protection obligations (such as India's Digital Personal Data Protection Act and Aadhaar usage guidelines) and adapt `/privacy` notice retention periods and grievance officer contact details accordingly.
