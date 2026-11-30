// Non-obvious Admin Portal route (set your private path via VITE_ADMIN_PATH in Netlify & .env.local)
const rawAdminPath = (import.meta.env.VITE_ADMIN_PATH || '/portal-control')
  .trim()
  .replace(/\/+$/, '');
export const ADMIN_BASE_PATH = rawAdminPath.startsWith('/')
  ? rawAdminPath
  : `/${rawAdminPath}`;
export const ADMIN_LOGIN_PATH = `${ADMIN_BASE_PATH}/auth`;
export const ADMIN_RESET_PATH = `${ADMIN_BASE_PATH}/reset-password`;

// Optional strict email allowlist configured via VITE_ADMIN_EMAILS (never hardcoded in public repo)
export const ALLOWED_ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

/**
 * Zero-Trust Admin check: always requires DB role === 'admin' (enforced independently by PostgreSQL RLS).
 * When VITE_ADMIN_EMAILS is configured, also restricts UI entry to those allowlisted email(s).
 */
export function isAuthorizedAdmin(profile) {
  if (!profile || profile.role !== 'admin') return false;
  if (ALLOWED_ADMIN_EMAILS.length > 0) {
    const email = (profile.email || '').trim().toLowerCase();
    return ALLOWED_ADMIN_EMAILS.includes(email);
  }
  return true;
}

export const ARABIC_DAY_TITLES = [
  'اليوم الأول',
  'اليوم الثاني',
  'اليوم الثالث',
  'اليوم الرابع',
  'اليوم الخامس',
  'اليوم السادس',
  'اليوم السابع',
  'اليوم الثامن',
  'اليوم التاسع',
  'اليوم العاشر',
];

export function getDefaultDayTitle(dayNumber) {
  return ARABIC_DAY_TITLES[dayNumber - 1] || `اليوم ${dayNumber}`;
}

export const ARABIC_MEAL_TITLES = [
  'الوجبة الأولى',
  'الوجبة الثانية',
  'الوجبة الثالثة',
  'الوجبة الرابعة',
  'الوجبة الخامسة',
  'الوجبة السادسة',
  'سناك / وجبة خفيفة',
];

export function getDefaultMealTitle(mealIndex) {
  return ARABIC_MEAL_TITLES[mealIndex] || `الوجبة ${mealIndex + 1}`;
}

export const SETS_REPS_PRESETS = [
  '4 × 12',
  '4 × 10',
  '3 × 15',
  '3 × 12',
  '3 × 10',
  '12-10-8-8',
  '4 × 8',
];

export const TRAINING_GOAL_PRESETS = [
  'تضخيم عضلي',
  'تنشيف وحرق دهون',
  'لياقة عامة',
  'زيادة القوة',
  'إعادة تشكيل الجسم',
];

export const CHECKIN_PHOTO_SLOTS = [
  { id: 'front', label: 'أمامي' },
  { id: 'back', label: 'خلفي' },
  { id: 'right', label: 'جانبي أيمن' },
  { id: 'left', label: 'جانبي أيسر' },
  { id: 'extra1', label: 'إضافية 1' },
  { id: 'extra2', label: 'إضافية 2' },
];

export function formatArabicDate(dateString) {
  if (!dateString) return '';
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateString));
  } catch {
    return new Date(dateString).toLocaleDateString('ar');
  }
}

export function formatFullArabicDate(dateString) {
  if (!dateString) return '';
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(dateString));
  } catch {
    return new Date(dateString).toLocaleDateString('ar');
  }
}

/**
 * Group exercises by section_name_snapshot while preserving first-appearance order.
 */
export function groupExercisesBySection(exercises = []) {
  const ordered = [...exercises].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  const groups = [];
  const map = new Map();

  for (const ex of ordered) {
    const sectionName = (ex.section_name_snapshot || 'تمارين عامة').trim();
    if (!map.has(sectionName)) {
      const group = { sectionName, items: [] };
      map.set(sectionName, group);
      groups.push(group);
    }
    map.get(sectionName).items.push(ex);
  }

  return groups;
}
