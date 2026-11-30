/**
 * Hybrid WhatsApp Check-In Utility (Zero Supabase Storage Usage)
 * - Normalizes Arabic-Indic digits (٠-٩) and Iraqi mobile numbers (07X / 96407X -> 9647X)
 * - Uses Web Share API immediately on user gesture (never pre-triggers Android's "Copied to clipboard" toast)
 * - Uses api.whatsapp.com/send for maximum compatibility across Android, iOS, and WhatsApp Business
 */

const ARABIC_DIGIT_MAP = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeDigits(raw = '') {
  return String(raw).replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGIT_MAP[ch] ?? ch);
}

/**
 * Clean and normalize international WhatsApp phone numbers (with Iraqi auto-normalization):
 * - "+964 0770 123 4567" -> "9647701234567"
 * - "009647701234567"    -> "9647701234567"
 * - "07701234567"        -> "9647701234567"
 * - "7701234567"         -> "9647701234567"
 * - "٠٧٧٠١٢٣٤٥٦٧"        -> "9647701234567"
 */
export function cleanWhatsAppNumber(raw = '') {
  let digits = normalizeDigits(raw).replace(/\D/g, '');
  if (!digits) return '';

  // Strip international 00 prefix
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Fix accidental leading zero after Iraq country code: 96407XXXXXXXXX -> 9647XXXXXXXXX
  if (digits.startsWith('9640') && digits.length >= 13) {
    digits = `964${digits.slice(4)}`;
  }

  // Convert local Iraqi mobile format: 07XXXXXXXXX (11 digits) -> 9647XXXXXXXXX
  if (digits.startsWith('07') && digits.length === 11) {
    digits = `964${digits.slice(1)}`;
  }

  // Convert local Iraqi mobile without leading zero: 7XXXXXXXXX (10 digits) -> 9647XXXXXXXXX
  if (digits.startsWith('7') && digits.length === 10) {
    digits = `964${digits}`;
  }

  return digits;
}

export function isValidGymWhatsAppNumber(raw = '') {
  const clean = cleanWhatsAppNumber(raw);
  if (!clean || clean.length < 10) return false;
  // Detect unmodified schema placeholder number
  if (clean === '9647700000000') return false;
  return true;
}

export function buildCheckinMessage(profile) {
  const memberCode = profile.member_code || '—';
  const fullName = (profile.full_name || '').trim() || '—';
  const phone = normalizeDigits((profile.phone || '').trim()) || '—';
  const height =
    profile.height_cm !== null &&
    profile.height_cm !== undefined &&
    String(profile.height_cm).trim() !== ''
      ? `${profile.height_cm} سم`
      : '—';
  const weight =
    profile.weight_kg !== null &&
    profile.weight_kg !== undefined &&
    String(profile.weight_kg).trim() !== ''
      ? `${profile.weight_kg} كغم`
      : '—';
  const goal = (profile.training_goal || '').trim() || '—';
  const notes = (profile.notes || '').trim() || 'لا توجد ملاحظات';

  return [
    '📋 بيانات مشترك G12',
    `🆔 المعرّف: ${memberCode}`,
    `👤 الاسم: ${fullName}`,
    `📱 الهاتف: ${phone}`,
    `📏 الطول: ${height}`,
    `⚖️ الوزن: ${weight}`,
    `🎯 الهدف: ${goal}`,
    `📝 ملاحظات: ${notes}`,
  ].join('\n');
}

export function buildWhatsAppUrl(phoneNumber, message = '') {
  const cleanPhone = cleanWhatsAppNumber(phoneNumber);
  const params = new URLSearchParams();
  if (cleanPhone) {
    params.set('phone', cleanPhone);
  }
  if (message) {
    params.set('text', message);
  }
  const qs = params.toString();
  return qs
    ? `https://api.whatsapp.com/send?${qs}`
    : 'https://api.whatsapp.com/send';
}

export async function copyTextSafely(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy execCommand fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function canUseNativeFileShare(files = []) {
  if (!files.length) return false;
  if (typeof navigator === 'undefined') return false;
  if (
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  ) {
    return false;
  }
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

/**
 * Triggered directly inside a click handler (BEFORE any slow network awaits)
 * so iOS Safari / Android Chrome keep the user-gesture active for navigator.share!
 */
export async function sendHybridWhatsAppCheckin({
  adminWhatsAppNumber,
  message,
  files = [],
}) {
  const directUrl = buildWhatsAppUrl(adminWhatsAppNumber, message);

  if (canUseNativeFileShare(files)) {
    try {
      await navigator.share({
        files,
        text: message,
        title: 'G12 Check-in',
      });
      return {
        method: 'web_share',
        directUrl,
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return {
          method: 'cancelled',
          directUrl,
        };
      }
      // Fall back to direct WhatsApp link on share failure
    }
  }

  window.open(directUrl, '_blank', 'noopener,noreferrer');
  return {
    method: 'wa_me',
    directUrl,
  };
}

export function openDirectWhatsAppChat(phoneNumber, message = '') {
  const url = buildWhatsAppUrl(phoneNumber, message);
  window.open(url, '_blank', 'noopener,noreferrer');
  return url;
}
