const version = "vaani-shell-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(["/", "/mark.svg", "/manifest.webmanifest"])),
  ),
);
self.addEventListener("fetch", (e) => {
  let u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    e.request.method !== "GET" ||
    (!u.pathname.startsWith("/_next/static/") &&
      u.pathname !== "/" &&
      u.pathname !== "/mark.svg") ||
    u.searchParams.has("_rsc")
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          let copy = r.clone();
          caches.open(version).then((c) => c.put(e.request, copy));
        }
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
