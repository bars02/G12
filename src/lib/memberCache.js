const CACHE_PREFIX = 'g12_member_cache_v1_';

// Auto-sync at most once every 6 hours unless the member taps the manual "تحديث" button.
// Saves ~90% of Supabase Free-Tier API calls & egress while keeping offline access instant (0ms).
export const AUTO_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function readMemberCache(userId) {
  if (!userId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function writeMemberCache(userId, patch) {
  if (!userId || typeof localStorage === 'undefined') return;
  try {
    const existing = readMemberCache(userId) || {};
    const next = { ...existing, ...patch };
    localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}

export function isCacheStale(syncedAt) {
  if (!syncedAt) return true;
  return Date.now() - Number(syncedAt) >= AUTO_SYNC_INTERVAL_MS;
}

export function clearAllMemberCaches() {
  if (typeof localStorage === 'undefined') return;
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}

export function formatSyncTimeArabic(timestamp) {
  if (!timestamp) return '';
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}
