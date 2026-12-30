const APP = "warpsend-v10";
const CDN = [
  "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js",
  "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"
];
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", ...CDN];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => Promise.allSettled(FILES.map(f => c.add(f)))));
  self.skipWaiting();
});
self.addEventListener("activate", e => e.waitUntil(clients.claim()));

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method === "POST" && url.searchParams.has("share-target")) return e.respondWith(receiveShare(req));
  const ours = url.origin === location.origin || CDN.includes(req.url);
  if (req.method !== "GET" || !ours) return;
  // newest version when online, saved copy when not
  e.respondWith(fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(APP).then(c => c.put(req.mode === "navigate" ? "./" : req, copy)));
    }
    return res;
  }).catch(async () => (await caches.match(req.mode === "navigate" ? "./" : req)) || Response.error()));
});

// hold shared files until the page picks them up
async function receiveShare(req) {
  const data = await req.formData(), cache = await caches.open("shared");
  let n = 0;
  for (const f of data.getAll("files")) {
    await cache.put("shared-" + Date.now() + "-" + n++, new Response(f, { headers: { "content-type": f.type, "x-name": encodeURIComponent(f.name) } }));
  }
  return Response.redirect("./?shared", 303);
}
