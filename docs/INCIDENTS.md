# When something fails

Fill in the names before launch.

| Role | Name | Phone |
| --- | --- | --- |
| First contact | _to fill in_ | |
| Backup contact | _to fill in_ | |
| Privacy or grievance officer | _to fill in_ | |

Alerts arrive at `ALERT_WEBHOOK_URL`. Set an uptime check on `https://your-domain.example/health` as well: a server that is down cannot send its own alert.

## First steps

1. Write down the time and what residents see.
2. Run `docker compose ps`, then `docker compose logs --since 30m backend`. Search for the request ID from the alert or the error message.
3. Fix or roll back first; look for the cause afterwards.

| Problem | What to do |
| --- | --- |
| `/health` returns 503 | MongoDB is unreachable. Check disk space and `docker compose logs mongo`, then `docker compose restart mongo` |
| Codes are not arriving | Check Twilio's status and balance. If the daily limit was reached, look for abuse in the logs before raising `SMS_DAILY_LIMIT` |
| Photos are not being checked | Gemini failed or its daily limit was reached. Reports still arrive, marked for an officer |
| A release broke something | Check out the previous version and run `docker compose up -d --build --wait` |
| Data is lost or damaged | Stop the backend, then follow the restore steps in [DEPLOYMENT.md](DEPLOYMENT.md) |

## If personal data may have leaked

1. Stop the leak: suspend the account, or take the site offline.
2. Keep the logs and a copy of the database. Do not delete anything.
3. Change the exposed secrets. A new `JWT_SECRET` signs everyone out and has no other effect. Do not change `AADHAAR_HMAC_SECRET` without a migration: sign-in and two-step sign-in depend on it.
4. Tell the privacy officer the same day. They decide whom to notify; Indian law sets short deadlines.

Afterwards, write down what happened, why, and what will prevent it.
