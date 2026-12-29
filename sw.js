/* نور البيت: the shell stays on the phone so the installed app opens with no
   network, while a new version of the page is fetched from the network first
   so a fix reaches everyone the next time they open it. */
const CACHE = 'nour-el-beit-v3';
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
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    /* Opening the page: the network decides, the cache is the fallback. */
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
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
