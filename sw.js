// Service Worker for Offline Caching
const CACHE_NAME = 'code-mcsandy-v1';
const urlsToCache = [
    '/',
    '/index.html',
    '/app.js',
    '/manifest.json',
    // Cache Tailwind (CDN, but SW intercepts)
    'https://cdn.tailwindcss.com',
    // Cache CodeMirror
    'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.css',
    'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/xml/xml.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/css/css.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/javascript/javascript.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/python/python.min.js',
    // Cache Pyodide (large, but essential; intercepts fetches)
    'https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.js',
    // Additional Pyodide files for better offline support (these are fetched dynamically but pre-cached where possible)
    'https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.asm.js',
    'https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.asm.data',
    'https://cdn.jsdelivr.net/pyodide/v0.23.4/full/pyodide.asm.wasm',
    // Pyodide packages (e.g., for numpy, etc., if used; SW will cache on first fetch)
];

// Install: Cache core files
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
            .then(() => self.skipWaiting())
    );
});

// Fetch: Serve from cache, fallback to network (offline-first)
self.addEventListener('fetch', event => {
    // Enhanced caching for Pyodide-related requests (dynamic files like .wasm, .data)
    if (event.request.url.includes('pyodide') || event.request.url.includes('jsdelivr')) {
        event.respondWith(
            caches.open(CACHE_NAME).then(cache => {
                return cache.match(event.request).then(response => {
                    if (response) return response;
                    return fetch(event.request).then(networkResponse => {
                        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
                            return networkResponse;
                        }
                        const responseToCache = networkResponse.clone();
                        cache.put(event.request, responseToCache);
                        return networkResponse;
                    }).catch(() => {
                        // Offline fallback: Return a basic error for Pyodide if not cached
                        return new Response('Pyodide asset not available offline. Reload online first.', { status: 503 });
                    });
                });
            })
        );
    } else {
        event.respondWith(
            caches.match(event.request)
                .then(response => response || fetch(event.request)
                    .then(networkResponse => {
                        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
                            return networkResponse;
                        }
                        const responseToCache = networkResponse.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseToCache));
                        return networkResponse;
                    })
                    .catch(() => {
                        // Offline fallback for other assets
                        return caches.match(event.request);
                    })
                )
        );
    }
});

// Activate: Clean old caches
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});