/**
 * Spendwise Service Worker (Web + Android PWA)
 * - Caches app shell for fast loading & offline support
 * - Network-first for API calls and HTML navigation
 * - Handles notification clicks to focus/open the target route
 */

const CACHE_NAME = 'spendwise-pwa-v1';
const APP_SHELL = [
    '/',
    '/dashboard.html',
    '/change-exchange.html',
    '/add-expense.html',
    '/daily-budget.html',
    '/budget.html',
    '/analytics.html',
    '/process.html',
    '/subscription.html',
    '/web.html',
    '/shared.css',
    '/shared.js',
    '/notifications.js',
    '/manifest.webmanifest',
    '/icons/icon.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    // Never cache live API responses
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(
            fetch(req).catch(() =>
                new Response(JSON.stringify({ success: false, offline: true, message: 'Offline mode active.' }), {
                    status: 503,
                    headers: { 'Content-Type': 'application/json' }
                })
            )
        );
        return;
    }

    // Network-first for HTML & JS so updates appear immediately, fallback to cache offline
    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.ok) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req).then((cached) => cached || caches.match('/dashboard.html')))
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = (event.notification.data && event.notification.data.url) || '/change-exchange.html';

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
            for (const client of clients) {
                if ('focus' in client) {
                    client.navigate(targetUrl).catch(() => {});
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});
