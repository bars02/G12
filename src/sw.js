import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

// Precache static app shell injected by vite-plugin-pwa (Admin chunk excluded)
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
clientsClaim();

// Allow instant activation when user taps "تحديث الآن" in PwaStatusBar
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// SPA offline navigation fallback (never intercept /auth/)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/auth\//],
  })
);

// NEVER cache Supabase Auth, RPC mutations, or Edge Functions
registerRoute(
  ({ url }) =>
    url.hostname.endsWith('.supabase.co') &&
    (url.pathname.startsWith('/auth/v1') ||
      url.pathname.startsWith('/rest/v1/rpc') ||
      url.pathname.startsWith('/functions/v1')),
  new NetworkOnly()
);

// Offline-resilient NetworkFirst reads for member workout/diet/supplements
registerRoute(
  ({ url, request }) =>
    request.method === 'GET' &&
    url.hostname.endsWith('.supabase.co') &&
    /^\/rest\/v1\/(profiles|member_courses|course_days|course_day_exercises|member_diets|member_custom_schedules)/.test(
      url.pathname
    ),
  new NetworkFirst({
    cacheName: 'g12-member-data-cache',
    networkTimeoutSeconds: 7,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 60 * 60 * 24, // 24 hours
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

// Cache Google Fonts for 1 year
registerRoute(
  /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
  new CacheFirst({
    cacheName: 'g12-google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

// ============================================================================
// WEB PUSH NOTIFICATIONS (Background Push + Notification Click Routing)
// ============================================================================
self.addEventListener('push', (event) => {
  let payload = {
    title: 'G12 Gym',
    body: 'لديك تحديث جديد في تطبيق G12',
    url: '/app/workout',
    icon: '/pwa-192x192.png',
    badge: '/favicon.png',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/pwa-192x192.png',
      badge: payload.badge || '/favicon.png',
      dir: 'rtl',
      lang: 'ar',
      vibrate: [180, 80, 180],
      tag: 'g12-notification',
      renotify: true,
      data: { url: payload.url || '/app/workout' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/app/workout';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.focus();
            if ('navigate' in client) {
              return client.navigate(targetUrl);
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
