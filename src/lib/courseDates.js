/**
 * Timezone-safe YYYY-MM-DD calendar utilities for G12 Course Duration & Archives
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoToUtcMs(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const match = ISO_DATE_RE.exec(isoDate.slice(0, 10));
  if (!match) return null;
  const [, y, m, d] = match;
  return Date.UTC(Number(y), Number(m) - 1, Number(d));
}

export function addDaysToIsoDate(isoDate, days) {
  const baseMs = parseIsoToUtcMs(isoDate);
  const numDays = Number(days);
  if (baseMs === null || !Number.isFinite(numDays)) return null;
  const target = new Date(baseMs + Math.round(numDays) * 86400000);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRemainingDays(endDateIso) {
  const endMs = parseIsoToUtcMs(endDateIso);
  const todayMs = parseIsoToUtcMs(getTodayIsoDate());
  if (endMs === null || todayMs === null) return null;
  return Math.round((endMs - todayMs) / 86400000);
}

export function formatIsoDateShort(isoDate) {
  if (!isoDate) return '—';
  const match = ISO_DATE_RE.exec(String(isoDate).slice(0, 10));
  if (!match) return String(isoDate);
  const [, y, m, d] = match;
  return `${Number(d)}/${Number(m)}/${y}`;
}

export function formatDaysArabic(days) {
  const n = Math.abs(Math.round(Number(days) || 0));
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوم`;
}

export function getCourseDurationStatus(course) {
  if (!course) {
    return {
      mode: 'none',
      label: 'بدون كورس',
      rangeLabel: '',
      badgeVariant: 'neutral',
      isExpired: false,
      isEndingSoon: false,
      remainingDays: null,
      startDate: null,
      endDate: null,
      durationDays: null,
    };
  }

  const startDate = course.start_date ? String(course.start_date).slice(0, 10) : null;
  const durationDays =
    course.duration_days !== null &&
    course.duration_days !== undefined &&
    Number(course.duration_days) > 0
      ? Number(course.duration_days)
      : null;

  const endDate = course.end_date
    ? String(course.end_date).slice(0, 10)
    : startDate && durationDays
    ? addDaysToIsoDate(startDate, durationDays)
    : null;

  if (!durationDays && !endDate) {
    return {
      mode: 'open',
      label: 'مدة مفتوحة',
      rangeLabel: startDate ? `يبدأ من ${formatIsoDateShort(startDate)}` : 'مدة مفتوحة',
      badgeVariant: 'neutral',
      isExpired: false,
      isEndingSoon: false,
      remainingDays: null,
      startDate,
      endDate: null,
      durationDays: null,
    };
  }

  const remainingDays = getRemainingDays(endDate);
  const rangeLabel =
    startDate && endDate
      ? `${formatIsoDateShort(startDate)} ← ${formatIsoDateShort(endDate)}`
      : endDate
      ? `ينتهي ${formatIsoDateShort(endDate)}`
      : '';

  if (remainingDays === null) {
    return {
      mode: 'open',
      label: durationDays ? `${formatDaysArabic(durationDays)}` : 'مدة مفتوحة',
      rangeLabel,
      badgeVariant: 'blue',
      isExpired: false,
      isEndingSoon: false,
      remainingDays: null,
      startDate,
      endDate,
      durationDays,
    };
  }

  if (remainingDays < 0) {
    return {
      mode: 'expired',
      label: `منتهي منذ ${formatDaysArabic(Math.abs(remainingDays))}`,
      rangeLabel,
      badgeVariant: 'danger',
      isExpired: true,
      isEndingSoon: false,
      remainingDays,
      startDate,
      endDate,
      durationDays,
    };
  }

  if (remainingDays === 0) {
    return {
      mode: 'ending_today',
      label: 'ينتهي اليوم',
      rangeLabel,
      badgeVariant: 'amber',
      isExpired: false,
      isEndingSoon: true,
      remainingDays: 0,
      startDate,
      endDate,
      durationDays,
    };
  }

  if (remainingDays <= 5) {
    return {
      mode: 'ending_soon',
      label: `متبقي ${formatDaysArabic(remainingDays)}`,
      rangeLabel,
      badgeVariant: 'amber',
      isExpired: false,
      isEndingSoon: true,
      remainingDays,
      startDate,
      endDate,
      durationDays,
    };
  }

  return {
    mode: 'active',
    label: `متبقي ${formatDaysArabic(remainingDays)}`,
    rangeLabel,
    badgeVariant: 'lime',
    isExpired: false,
    isEndingSoon: false,
    remainingDays,
    startDate,
    endDate,
    durationDays,
  };
}

export const COURSE_DURATION_PRESETS = [
  { label: 'مفتوحة', days: null },
  { label: '30 يوم', days: 30 },
  { label: '45 يوم', days: 45 },
  { label: '60 يوم', days: 60 },
  { label: '90 يوم', days: 90 },
];
