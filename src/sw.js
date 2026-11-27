/* eslint-disable no-restricted-globals */
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

// Clean up outdated precaches from earlier deployments
cleanupOutdatedCaches();

// Precache the Vite-built application shell, static icons, and offline.html
precacheAndRoute(self.__WB_MANIFEST || []);

// =============================================================================
// 1. STRICT SECURITY EXCLUSIONS — NEVER CACHE PRIVATE / AUTH / API / PENDING
// =============================================================================
const NEVER_CACHE_HOSTS = new Set([
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firestore.googleapis.com',
  'fcmregistrations.googleapis.com',
  'firebaseinstallations.googleapis.com',
]);

// Block caching of backend API routes, auth endpoints, Firestore queries,
// and any private/authenticated/pending media URLs.
registerRoute(
  ({ url }) => {
    if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
      return true;
    }
    if (NEVER_CACHE_HOSTS.has(url.hostname)) {
      return true;
    }
    if (
      url.pathname.includes('/authenticated/') ||
      url.pathname.includes('pending-uploads') ||
      url.pathname.includes('pending-uploads%2F')
    ) {
      return true;
    }
    return false;
  },
  new NetworkOnly()
);

// =============================================================================
// 2. STATIC GOOGLE FONTS CACHE
// =============================================================================
registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'sjski-fonts-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 20,
        maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// =============================================================================
// 3. PUBLIC APPROVED PHOTO THUMBNAILS (ONLY PUBLIC UPLOAD / THUMBNAIL PATHS)
//    Never matches /authenticated/ or pending-uploads paths.
// =============================================================================
registerRoute(
  ({ request, url }) => {
    if (request.destination !== 'image') return false;
    if (url.pathname.includes('/authenticated/') || url.pathname.includes('pending-uploads')) {
      return false;
    }
    const isCloudinaryPublicThumb =
      url.hostname === 'res.cloudinary.com' &&
      url.pathname.includes('/image/upload/') &&
      url.pathname.includes('w_640') &&
      url.pathname.includes('published-photos/');
    const isFirebasePublicThumb =
      url.hostname === 'firebasestorage.googleapis.com' &&
      url.pathname.includes('thumbnails%2F');
    return isCloudinaryPublicThumb || isFirebasePublicThumb;
  },
  new CacheFirst({
    cacheName: 'sjski-public-thumbs-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 120,
        maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// =============================================================================
// 4. PUBLIC APPROVED HIGH-RES PHOTOGRAPHS & ALBUM COVERS
// =============================================================================
registerRoute(
  ({ request, url }) => {
    if (request.destination !== 'image') return false;
    if (url.pathname.includes('/authenticated/') || url.pathname.includes('pending-uploads')) {
      return false;
    }
    const isCloudinaryPublicPhoto =
      url.hostname === 'res.cloudinary.com' &&
      url.pathname.includes('/image/upload/') &&
      (url.pathname.includes('published-photos/') || url.pathname.includes('album-covers/'));
    const isFirebasePublicPhoto =
      url.hostname === 'firebasestorage.googleapis.com' &&
      (url.pathname.includes('published-photos%2F') || url.pathname.includes('album-covers%2F'));
    return isCloudinaryPublicPhoto || isFirebasePublicPhoto;
  },
  new StaleWhileRevalidate({
    cacheName: 'sjski-public-photos-v1',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({
        maxEntries: 50,
        maxAgeSeconds: 60 * 60 * 24 * 14, // 14 days
        purgeOnQuotaError: true,
      }),
    ],
  })
);

// =============================================================================
// 5. NAVIGATION HANDLER WITH SAFE OFFLINE FALLBACK
// =============================================================================
registerRoute(
  ({ request, url }) => {
    if (request.mode !== 'navigate') return false;
    if (url.pathname.startsWith('/api/')) return false;
    return true;
  },
  async ({ request }) => {
    try {
      return await fetch(request);
    } catch {
      // Serve precached SPA shell so cached public pages work offline,
      // falling back to standalone /offline.html if shell isn't cached.
      const shell =
        (await caches.match('/index.html', { ignoreSearch: true })) ||
        (await caches.match('/offline.html', { ignoreSearch: true }));
      if (shell) return shell;
      return new Response('Offline — please reconnect to view Batch 2023 memories.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  }
);

// =============================================================================
// 6. SAFE UPDATE ACTIVATION (USER-INITIATED ONLY)
// =============================================================================
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// =============================================================================
// 7. OPTIONAL WEB PUSH NOTIFICATIONS (FIREBASE CLOUD MESSAGING)
//    Single unified SW prevents duplicate service worker registration.
// =============================================================================
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'Batch 2023 — Our Memories', body: event.data.text() } };
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'Batch 2023 — Our Memories';
  const body = notif.body || data.body || 'New update from Saint Joseph School of Kiangan Inc.';
  const targetUrl = data.url || '/';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'sjski-batch2023',
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate?.(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
