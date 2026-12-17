const root = new URL("/vacaciones-app/", self.location.origin).href;
if (self.registration.scope !== root) throw Error("Ámbito incorrecto");

const prefix = "travel-buddies:/vacaciones-app/:";
const version = prefix + "__VERSION__";
const files = new Map(
  __ASSETS__.map(([path, integrity]) => [root + path, integrity]),
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      // Atomic precache. Never copy runtime responses into Cache Storage.
      await cache.addAll(
        Array.from(
          files,
          ([url, integrity]) =>
            new Request(url, {
              integrity,
              credentials: "omit",
              cache: "reload",
              redirect: "error",
            }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" ||
    req.headers.has("authorization") ||
    req.headers.has("range")
  )
    return;
  const url = req.url === root ? root + "index.html" : req.url;
  if (!files.has(url)) return;
  event.respondWith(
    (async () => {
      // A navigation sees the latest deployment without reloading open forms.
      if (url === root + "index.html") {
        try {
          const response = await fetch(req, { cache: "no-cache" });
          if (response.ok) return response;
        } catch {
          /* use the verified shell */
        }
      }
      return (await caches.match(url, { cacheName: version })) ?? fetch(req);
    })(),
  );
});
