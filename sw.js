/* نور البيت: the shell stays on the phone so the installed app opens with no
   network, while a new version of the page always comes from the network when
   there is one, so a fix reaches everyone on the very next open. */
const CACHE = 'nour-el-beit-v9';
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => cache.addAll(SHELL))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();
            const old = keys.filter((key) => key !== CACHE);
            await Promise.all(old.map((key) => caches.delete(key)));
            await self.clients.claim();
            /* A real upgrade, not a first install: reload the open pages so the
               new build takes over now instead of after another open. */
            if (old.length) {
                const clients = await self.clients.matchAll({ type: 'window' });
                clients.forEach((client) => {
                    try {
                        client.navigate(client.url);
                    } catch (e) {}
                });
            }
        })(),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    /* Opening the page: the network decides, never the browser's own cache,
       so a new index.html is not held back by a ten minute header. The cache
       is only the offline fallback. */
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request, { cache: 'no-store' })
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put('./', copy));
                    return response;
                })
                .catch(() => caches.match('./').then((hit) => hit || caches.match(request))),
        );
        return;
    }

    /* Files and fonts: the cache answers at once and refreshes in the background. */
    event.respondWith(
        caches.open(CACHE).then(async (cache) => {
            const hit = await cache.match(request, { ignoreSearch: true });
            const network = fetch(request)
                .then((response) => {
                    if (response && response.ok) cache.put(request, response.clone());
                    return response;
                })
                .catch(() => hit);
            return hit || network;
        }),
    );
});
