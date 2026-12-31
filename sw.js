// الإصدار ده بيتغير مع كل نشر — بيخلي المتصفح ينزّل نسخة جديدة ويشيل الكاش القديم
const VERSION = "2027-01-01.1";
const CACHE = "sc-" + VERSION;
const ASSETS = ["./", "./index.html", "./app-v3.css", "./app-v11.js", "./data-v3.js", "./data-detail.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./policy.css", "./policy.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// الشبكة الأول دايمًا، والكاش بديل لما النت يقطع
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-store" })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./index.html")))
  );
});

self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
