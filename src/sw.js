import { clientsClaim } from 'workbox-core';
import {
  addRoute,
  cleanupOutdatedCaches,
  matchPrecache,
  precache,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

const APP_SHELL_URL = '/';

// Precache static app shell injected by vite-plugin-pwa (Admin chunk excluded).
// vite.config.js rewrites `index.html` -> `/` so Cloudflare Workers never returns
// a 307 redirect during precache install or navigation fallback.
precache(self.__WB_MANIFEST);
cleanupOutdatedCaches();
clientsClaim();

// Activate new service worker immediately on install so any iOS Safari client
// previously stuck on a redirected precache recovers automatically on reload.
self.addEventListener('install', () => {
  self.skipWaiting();
});

// Allow instant activation when user taps "تحديث الآن" in PwaStatusBar
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/**
 * Rebuild a clean non-redirected HTML Response for Safari/WebKit.
 * Strips internal redirect flags (`response.redirected`), `location`, and
 * compression headers (`content-encoding`/`content-length`) after decoding
 * body bytes so iOS Safari never throws:
 * "Response served by service worker has redirections" or decode errors.
 */
async function buildSafariSafeHtmlResponse(response) {
  const body = await response.arrayBuffer();
  const headers = new Headers(response.headers);
  headers.delete('location');
  headers.delete('content-encoding');
  headers.delete('content-length');
  if (!headers.has('content-type')) {
    headers.set('content-type', 'text/html; charset=utf-8');
  }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText || 'OK',
    headers,
  });
}

/**
 * Safari-compatible SPA navigation handler:
 * - Serves precached `/` first (instant boot & offline gym-basement support)
 *   rebuilt as a clean non-redirected Response.
 * - Falls back to fetching canonical `/` (never `/index.html`) with
 *   `redirect: 'follow'` and rebuilds a clean Response if cache was evicted.
 */
async function handleSpaNavigation({ request }) {
  try {
    const cached = await matchPrecache(APP_SHELL_URL);
    if (cached && cached.ok && !cached.redirected) {
      return await buildSafariSafeHtmlResponse(cached.clone());
    }
  } catch {
    // Ignore cache lookup failure and fall back to network
  }

  const networkResponse = await fetch(
    new Request(APP_SHELL_URL, {
      credentials: 'same-origin',
      redirect: 'follow',
    })
  );

  if (
    networkResponse &&
    networkResponse.ok &&
    networkResponse.type !== 'opaqueredirect'
  ) {
    return await buildSafariSafeHtmlResponse(networkResponse);
  }

  const fallbackResponse = await fetch(
    new Request(request.url, {
      credentials: 'same-origin',
      redirect: 'follow',
    })
  );

  if (
    fallbackResponse &&
    fallbackResponse.ok &&
    fallbackResponse.type !== 'opaqueredirect'
  ) {
    return await buildSafariSafeHtmlResponse(fallbackResponse);
  }

  return Response.error();
}

// Register SPA navigation fallback BEFORE Workbox's precache route so EVERY
// HTML navigation (`/`, `/login`, `/app/*`, `/privacy`, `/?code=...`, `/index.html`)
// is guaranteed to receive a clean, non-redirected Response on iOS Safari.
registerRoute(
  new NavigationRoute(handleSpaNavigation, {
    denylist: [/^\/auth\//],
  })
);

// Serve precached static assets (JS, CSS, PNG, manifest) without HTML/directory
// URL rewriting (`directoryIndex: null`, `cleanURLs: false`).
addRoute({
  directoryIndex: null,
  cleanURLs: false,
});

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
        statuses: [200],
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
      tag: 'g12-notification',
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
