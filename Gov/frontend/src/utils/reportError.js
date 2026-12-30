import api from '../config/api';

let sent = 0;

/** Tell the server about a failure in the browser. Sends no page content or personal data. */
export function reportError(error) {
  if (!import.meta.env.PROD || sent >= 5) return;
  sent += 1;
  api
    .post('/api/client-errors', {
      message: String(error?.message || error).slice(0, 300),
      stack: String(error?.stack || '').slice(0, 1500),
      path: window.location.pathname,
    })
    .catch(() => {});
}
