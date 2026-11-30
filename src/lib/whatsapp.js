/**
 * Hybrid WhatsApp Check-In Utility (Zero Supabase Storage Usage)
 * - Uses Web Share API with files on supported mobile browsers / PWAs
 * - Automatically copies formatted message to clipboard as a safety net
 * - Provides direct wa.me deep-link fallback for desktop & direct chat access
 */

export function cleanWhatsAppNumber(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  return digits;
}

export function buildCheckinMessage(profile) {
  const memberCode = profile.member_code || '—';
  const fullName = (profile.full_name || '').trim() || '—';
  const phone = (profile.phone || '').trim() || '—';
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
  if (!cleanPhone) {
    return message
      ? `https://wa.me/?text=${encodeURIComponent(message)}`
      : 'https://wa.me/';
  }
  return message
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${cleanPhone}`;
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
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

export async function sendHybridWhatsAppCheckin({
  adminWhatsAppNumber,
  message,
  files = [],
}) {
  // Always copy formatted text first as a safety net for WhatsApp versions that drop text when sharing multiple files
  const copied = await copyTextSafely(message);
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
        copied,
        directUrl,
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return {
          method: 'cancelled',
          copied,
          directUrl,
        };
      }
      // Fall back to direct wa.me link on share errors
    }
  }

  window.open(directUrl, '_blank', 'noopener,noreferrer');
  return {
    method: 'wa_me',
    copied,
    directUrl,
  };
}

export async function openDirectWhatsAppChat(phoneNumber, message = '') {
  if (message) {
    await copyTextSafely(message);
  }
  const url = buildWhatsAppUrl(phoneNumber, message);
  window.open(url, '_blank', 'noopener,noreferrer');
  return url;
}
