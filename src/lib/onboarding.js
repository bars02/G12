const PENDING_ONBOARDING_KEY = 'g12_pending_onboarding_v1';
const ADMIN_DEVICE_MODE_KEY = 'g12_admin_device_mode_v1';
const GOOGLE_AUTH_INTENT_KEY = 'g12_google_auth_intent_v1';
const AUTH_REDIRECT_NOTICE_KEY = 'g12_auth_redirect_notice_v1';
const ONBOARDING_TTL_MS = 20 * 60 * 1000; // 20 minutes (survives Google OAuth redirect on iOS Safari)
const INTENT_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function savePendingOnboarding({ full_name, phone }) {
  if (typeof window === 'undefined') return;
  const cleanName = String(full_name || '').trim().slice(0, 120);
  const cleanPhone = String(phone || '').trim().slice(0, 30);
  if (!cleanName && !cleanPhone) return;

  try {
    localStorage.setItem(
      PENDING_ONBOARDING_KEY,
      JSON.stringify({
        full_name: cleanName,
        phone: cleanPhone,
        expiresAt: Date.now() + ONBOARDING_TTL_MS,
      })
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function readPendingOnboarding() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PENDING_ONBOARDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      clearPendingOnboarding();
      return null;
    }
    if (parsed.expiresAt && Date.now() > Number(parsed.expiresAt)) {
      clearPendingOnboarding();
      return null;
    }
    const full_name = String(parsed.full_name || '').trim().slice(0, 120);
    const phone = String(parsed.phone || '').trim().slice(0, 30);
    if (!full_name && !phone) {
      clearPendingOnboarding();
      return null;
    }
    return { full_name, phone };
  } catch {
    clearPendingOnboarding();
    return null;
  }
}

export function clearPendingOnboarding() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_ONBOARDING_KEY);
  } catch {
    // Ignore
  }
}

export function isAdminDeviceMode() {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(ADMIN_DEVICE_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdminDeviceMode(enabled) {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      localStorage.setItem(ADMIN_DEVICE_MODE_KEY, '1');
    } else {
      localStorage.removeItem(ADMIN_DEVICE_MODE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function saveGoogleAuthIntent(intent) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      GOOGLE_AUTH_INTENT_KEY,
      JSON.stringify({
        intent, // 'signin' | 'signup'
        expiresAt: Date.now() + INTENT_TTL_MS,
      })
    );
  } catch {
    // Ignore
  }
}

export function readGoogleAuthIntent() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GOOGLE_AUTH_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.expiresAt && Date.now() > Number(parsed.expiresAt))) {
      clearGoogleAuthIntent();
      return null;
    }
    return parsed.intent || null;
  } catch {
    clearGoogleAuthIntent();
    return null;
  }
}

export function clearGoogleAuthIntent() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GOOGLE_AUTH_INTENT_KEY);
  } catch {
    // Ignore
  }
}

export function setAuthRedirectNotice(code) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTH_REDIRECT_NOTICE_KEY, String(code || ''));
  } catch {
    // Ignore
  }
}

export function consumeAuthRedirectNotice() {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(AUTH_REDIRECT_NOTICE_KEY);
    if (val) {
      localStorage.removeItem(AUTH_REDIRECT_NOTICE_KEY);
      return val;
    }
    return null;
  } catch {
    return null;
  }
}
