/* Public assets + offline fallback only. Never cache navigation HTML, API
   responses or private data: navigations are network-first (with navigation
   preload so HTML starts downloading before this worker boots) and only fall
   back to the precached public offline page when the network fails. */
const CACHE = "ceyo-public-assets-v2";
const SHELL = ["/offline.html", "/site.webmanifest", "/app-icon-192.png", "/app-icon-512.png", "/favicon.png"];
const LIMIT = 160;
function cacheable(request) {
  const url = new URL(request.url);
  return request.method === "GET" && url.origin === self.location.origin &&
    !url.search && /^\/assets\/[\w./-]+-[\w-]{8,}\.(js|css|woff2?|png|jpe?g|webp|avif|svg)$/.test(url.pathname);
}
self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  await self.skipWaiting();
})()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith("ceyo-public-assets-") && key !== CACHE).map(key => caches.delete(key)));
  if (self.registration.navigationPreload) {
    try { await self.registration.navigationPreload.enable(); } catch { /* unsupported */ }
  }
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  if (event.request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const preload = await event.preloadResponse;
        if (preload) return preload;
        return await fetch(event.request);
      } catch {
        const cache = await caches.open(CACHE);
        return (await cache.match("/offline.html")) ||
          new Response("Ceyo is offline. Reconnect and try again.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }
  if (!cacheable(event.request)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(event.request);
    if (hit) return hit;
    const response = await fetch(event.request);
    // The deployment, not a URL alone, must explicitly mark a response public/immutable.
    const policy = response.headers.get("cache-control") || "";
    if (response.ok && response.type === "basic" && /\bpublic\b/i.test(policy) && /\bimmutable\b/i.test(policy) && !/\b(private|no-store)\b/i.test(policy)) {
      await cache.put(event.request, response.clone());
      const keys = (await cache.keys()).filter(key => !SHELL.includes(new URL(key.url).pathname));
      await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT)).map(key => cache.delete(key)));
    }
    return response;
  })());
});/* Tapping a system notification opens (or focuses) the app on the linked screen. Same-origin paths only. */
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const raw = event.notification.data && event.notification.data.url;
  const path = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  event.waitUntil((async () => {
    const target = new URL(path, self.location.origin).href;
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of open) {
      if (new URL(client.url).origin === self.location.origin) { await client.focus(); if ("navigate" in client) await client.navigate(target).catch(() => {}); return; }
    }
    await self.clients.openWindow(target);
  })());
});
