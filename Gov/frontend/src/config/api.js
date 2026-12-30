import axios from 'axios';
import { clearSessionUser } from '../utils/storage';

const RAW_API_URL = import.meta.env.REACT_APP_API_URL || '';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');
export const SOCKET_URL = API_BASE_URL || undefined;

/**
 * Resolve backend media URL safely across relative proxy and cross-origin deployments.
 */
export function getMediaUrl(mediaPath) {
  if (!mediaPath) return '';
  if (/^https?:\/\//i.test(mediaPath)) return mediaPath;
  return `${API_BASE_URL}${mediaPath.startsWith('/') ? mediaPath : `/${mediaPath}`}`;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

// Redirect gracefully on expired or revoked sessions
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const reqUrl = error?.config?.url || '';
    const isAuthAttempt =
      reqUrl.includes('/api/users/login') ||
      reqUrl.includes('/api/users/reset-password') ||
      reqUrl.includes('/api/users/verify-otp') ||
      reqUrl.includes('/api/users/me') ||
      reqUrl.endsWith('/api/users');

    // The account must finish its security setup before it can do anything else
    if (['PASSWORD_CHANGE_REQUIRED', 'MFA_SETUP_REQUIRED'].includes(error?.response?.data?.code)) {
      window.location.assign('/security');
    }

    if (status === 401 && !isAuthAttempt) {
      clearSessionUser();
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  }
);

export default api;
