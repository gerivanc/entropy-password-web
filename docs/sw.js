/*
 * EntroPy Password Generator — Service Worker (PWA) · gerivan.me brand standard
 * Copyright © 2025-2026 Gerivan Costa dos Santos · MIT License
 * GitHub: https://github.com/gerivanc/entropy-password-web
 *
 * - Makes the site installable and lets it open offline after the first visit.
 * - Only same-origin GET requests are handled; the site has no third-party
 *   requests (fonts and libraries are self-hosted).
 * - Pages: network first (fresh content), falling back to the cache offline.
 *   Static assets: cache first.
 */
'use strict';

// CACHE_VERSION: bump this on any deploy that changes a file WITHOUT also
// changing that file's own "?v=" query string (a stylesheet/script edited
// in place). Bumping purges the old cache wholesale on activate, so stale
// bytes under an unchanged URL can never outlive a deploy. See the fetch
// handler below for the complementary fix (stale-while-revalidate instead
// of pure cache-first), which protects future edits that forget to do this.
const CACHE_VERSION = 'entropy-brand-3';
const ASSETS = [
    "/",
    "/entropyweb-pt.html",
    "/entropyweb.html",
    "/index-pt.html",
    "/index.html",
    "/assets/brand/brand-prefs.js?v=2",
    "/assets/brand/brand.css?v=2",
    "/assets/brand/brand.js?v=2",
    "/assets/brand/fonts/OFL-AtkinsonHyperlegible.txt",
    "/assets/brand/fonts/OFL-JetBrainsMono.txt",
    "/assets/brand/fonts/OFL-Orbitron.txt",
    "/assets/brand/fonts/atkinson-hyperlegible-latin-400-italic.woff2",
    "/assets/brand/fonts/atkinson-hyperlegible-latin-400-normal.woff2",
    "/assets/brand/fonts/atkinson-hyperlegible-latin-700-italic.woff2",
    "/assets/brand/fonts/atkinson-hyperlegible-latin-700-normal.woff2",
    "/assets/brand/fonts/jetbrains-mono-latin-400-normal.woff2",
    "/assets/brand/fonts/jetbrains-mono-latin-700-normal.woff2",
    "/assets/brand/fonts/orbitron-latin-500-normal.woff2",
    "/assets/brand/fonts/orbitron-latin-700-normal.woff2",
    "/assets/brand/fonts/orbitron-latin-900-normal.woff2",
    "/assets/brand/icons/apple-touch-icon.png",
    "/assets/brand/icons/favicon-96x96.png",
    "/assets/brand/icons/favicon.svg",
    "/assets/brand/icons/icon-192.png",
    "/assets/brand/icons/icon-512.png",
    "/assets/brand/icons/icon-maskable-512.png",
    "/assets/brand/pwa.js?v=2",
    "/assets/css/entropyweb.css?v=5",
    "/assets/js/entropyweb-1.js?v=5",
    "/assets/js/entropyweb-pt-1.js?v=5",
    "/assets/js/index-1.js?v=3",
    "/favicon.svg",
    "/site.webmanifest"
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_VERSION).then((cache) =>
        Promise.all(ASSETS.map((url) => cache.add(url).catch(() => undefined)))
    ).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (req.mode === 'navigate') {
        event.respondWith(fetch(req, { cache: 'no-store' }).then((res) => {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
            return res;
        }).catch(async () => (await caches.match(req)) || (await caches.match('/entropyweb.html')) || caches.match('/')));
        return;
    }
    // Static assets (CSS/JS/fonts/images): stale-while-revalidate, not pure
    // cache-first. A cache hit is served immediately for speed, but a
    // network fetch always runs alongside it and refreshes the cache for
    // next time — with { cache: 'no-store' } so this revalidation always
    // reaches the server instead of being quietly answered by the browser's
    // own HTTP cache (GitHub Pages sends Cache-Control on these files, which
    // would otherwise mask an update for as long as that header allows).
    // This matters because this project versions assets with a "?v=" query
    // string bumped by hand on real content changes — if that bump is ever
    // missed, cache-first would serve the old bytes under the unchanged URL
    // forever (what required a manual Ctrl+F5 to clear). Stale-while-
    // revalidate instead self-heals on the very next reload.
    event.respondWith(caches.open(CACHE_VERSION).then((cache) => cache.match(req).then((cached) => {
        const network = fetch(req, { cache: 'no-store' }).then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
        }).catch(() => cached);
        return cached || network;
    })));
});
