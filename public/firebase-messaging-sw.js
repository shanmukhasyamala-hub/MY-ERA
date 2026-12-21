/* eslint-disable no-undef */
/**
 * MY ERA — Firebase Cloud Messaging (FCM) Background Service Worker
 * Handles background push notifications and focuses/opens MY ERA on notification click.
 * Never embeds private credentials or accesses Secret Diary data.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle standard Web Push & FCM background push events
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { notification: { title: 'MY ERA Reminder', body: event.data.text() } };
    }
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'MY ERA';
  const body = notif.body || data.body || 'You have a new life reminder waiting in MY ERA.';
  const targetUrl = data.url || '/';
  const tag = data.tag || 'my-era-notification';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag,
      renotify: true,
      data: { url: targetUrl, type: data.type || 'general' },
    })
  );
});

// Focus existing MY ERA tab or open a new window when user taps a push notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'MY_ERA_NOTIFICATION_CLICK',
            url: targetUrl,
            data: event.notification.data || {},
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
