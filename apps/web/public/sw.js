const version = "vaani-shell-16";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const shell = await fetch("/", { cache: "reload" });
      if (!shell.ok) throw Error("App unavailable");
      const html = await shell.clone().text();
      const assets = [
        ...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g),
      ].map((m) => m[1]);
      await cache.addAll([
        ...new Set([
          "/mark.svg",
          "/dots.svg",
          "/typography.css",
          "/manifest.webmanifest",
          "/inference.js",
          "/voice-print.js",
          "/loop-guard.mjs",
          "/indic.mjs",
          "/indic-worker.js",
          ...assets,
        ]),
      ]);
      await cache.put("/", shell);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("vaani-shell-") && name !== version)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    u.search ||
    r.headers.has("authorization")
  )
    return;
  if (
    ![
      "/",
      "/mark.svg",
      "/dots.svg",
      "/typography.css",
      "/manifest.webmanifest",
      "/inference.js",
      "/voice-print.js",
      "/loop-guard.mjs",
      "/indic.mjs",
      "/indic-worker.js",
    ].includes(u.pathname) &&
    !u.pathname.startsWith("/_next/static/") &&
    !u.pathname.startsWith("/runtime/")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      try {
        const response = await fetch(r);
        if (response.ok) await cache.put(r, response.clone()).catch(() => {});
        return response;
      } catch {
        return (await cache.match(r)) || Response.error();
      }
    })(),
  );
});
