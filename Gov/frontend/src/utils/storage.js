const SESSION_KEY = 'userInfo';

export function readSafeJson(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (_err) {
    try {
      window.localStorage.removeItem(key);
    } catch (_e) {
      // Ignore storage removal errors
    }
    return fallback;
  }
}

export function writeSafeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (_err) {
    // Ignore quota/private mode errors gracefully
  }
}

/**
 * Persist non-sensitive UI user summary only (never raw Aadhaar or JWT tokens).
 */
export function writeSessionUser(user) {
  if (!user || typeof user !== 'object') {
    clearSessionUser();
    return null;
  }
  const safeUser = {
    _id: user._id,
    name: user.name,
    citizenId: user.citizenId || null,
    adharLast4: user.adharLast4 || 'xxxx',
    adharMasked: user.adharMasked || `xxxx-xxxx-${user.adharLast4 || 'xxxx'}`,
    mobileNumber: user.mobileNumber,
    userType: user.userType,
    department: user.department || 'None',
    permissions: user.permissions || { canRead: true, canWrite: true, canDelete: false },
    mustChangePassword: Boolean(user.mustChangePassword),
    mfaEnabled: Boolean(user.mfaEnabled),
  };
  writeSafeJson(SESSION_KEY, safeUser);
  return safeUser;
}

export function readSessionUser() {
  const parsed = readSafeJson(SESSION_KEY, null);
  if (!parsed || typeof parsed !== 'object' || !parsed._id || !parsed.userType) {
    return null;
  }
  return parsed;
}

export function clearSessionUser() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch (_err) {
    // Ignore
  }
}
