import api from '../config/api';
import { clearSessionUser } from './storage';

const HOME = { admin: '/admin-dashboard', officer: '/officer-dashboard' };

/** The page a signed-in user starts on. Unfinished account security comes first. */
export function homeFor(user) {
  if (user.mustChangePassword || (user.userType === 'admin' && !user.mfaEnabled)) return '/security';
  return HOME[user.userType] || '/dashboard';
}

export async function signOut(allDevices = false) {
  try {
    await api.post('/api/users/logout', { allDevices });
  } catch (_err) {
    // The local copy is removed either way
  }
  clearSessionUser();
}
