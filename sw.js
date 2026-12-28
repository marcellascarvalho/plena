const C = "plena-17", F = ["./", "style.css", "app.js", "manrope.woff2", "inter.woff2", "icon-192.png", "icon-180.png", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x.startsWith("plena-")).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("./"))));
});
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || "PLENA", { body: d.body || "Uma parte da sua vida pede atenção.", icon: "icon-192.png", tag: d.tag, data: d.url || "./" }));
});
self.addEventListener("notificationclick", e => { e.notification.close(); const u = e.notification.data || "./"; e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(w => { if (!w[0]) return clients.openWindow(u); w[0].postMessage({ ir: u.split("#")[1] || "home" }); return w[0].focus(); })); });
