import { supabase } from './supabase';

export const VAPID_PUBLIC_KEY = (
  import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
).trim();

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer) {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosBrowserNeedsInstall() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true;
  return isIos && !isStandalone;
}

export function getNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function getCurrentPushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeToPush(userId) {
  if (!isPushSupported()) {
    throw new Error('المتصفح الحالي لا يدعم إشعارات التطبيق.');
  }
  if (!VAPID_PUBLIC_KEY) {
    throw new Error('مفتاح إشعارات VAPID غير مضبوط في بيئة التطبيق.');
  }
  if (!userId) {
    throw new Error('يجب تسجيل الدخول أولاً.');
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    throw new Error(
      'تم رفض إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح أو الهاتف.'
    );
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'));
  const auth = arrayBufferToBase64Url(subscription.getKey('auth'));

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      user_agent: (navigator.userAgent || '').slice(0, 220),
    },
    { onConflict: 'endpoint' }
  );

  if (error) {
    throw new Error(
      error.code === '42P01'
        ? 'جدول الإشعارات غير مفعّل بعد في قاعدة البيانات (شغّل ملف upgrade_v2_atomic_and_push.sql).'
        : error.message || 'تعذر حفظ اشتراك الإشعارات.'
    );
  }

  return subscription;
}

export async function unsubscribeFromPush() {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return true;

  await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', subscription.endpoint);

  await subscription.unsubscribe();
  return true;
}

export async function showLocalTestNotification() {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    throw new Error('فعّل الإشعارات أولاً لتجربتها.');
  }
  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification('إشعارات G12 مفعّلة بنجاح', {
    body: 'ستصلك تنبيهات فورية عند تحديث كورسك التدريبي أو نظامك الغذائي.',
    icon: '/pwa-192x192.png',
    badge: '/favicon.png',
    dir: 'rtl',
    lang: 'ar',
    vibrate: [160, 70, 160],
    data: { url: '/app/workout' },
  });
}
