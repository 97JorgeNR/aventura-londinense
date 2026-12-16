const CACHE_NAME = "aventura-londinense-v23";

const NUMEROS = [
  "01a","01b",
  "02a","02b",
  "03a","03b",
  "04a","04b","04c",
  "05a","05b","05c",
  "06a","06b","06c",
  "07a","07b","07c",
  "08a","08b",
  "09"
];

const FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  ...NUMEROS.map(n => `./audioguia/torre_${n}.mp3`),
  ...NUMEROS.map(n => {
    const ext = ["01a","01b","02a","04c"].includes(n)
      ? "jfif"
      : n === "03a" ? "JPG" : "jpg";
    return `./audioguia/fotos/torre_${n}.${ext}`;
  })
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k =>
          k.startsWith("aventura-londinense-") &&
          k !== CACHE_NAME
        ).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    const range = event.request.headers.get("range");

    if (cached && range &&
        new URL(event.request.url).pathname.endsWith(".mp3")) {

      const buffer = await cached.arrayBuffer();
      const size = buffer.byteLength;
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);

      if (!match || (!match[1] && !match[2])) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${size}`
          }
        });
      }

      let start = match[1]
        ? Number(match[1])
        : Math.max(0, size - Number(match[2]));

      let end = match[1] && match[2]
        ? Math.min(Number(match[2]), size - 1)
        : size - 1;

      if (start >= size || start > end) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${size}`
          }
        });
      }

      return new Response(buffer.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": String(end - start + 1),
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Accept-Ranges": "bytes"
        }
      });
    }

    if (cached) return cached;

    try {
      const response = await fetch(event.request);

      if (response.status === 200 &&
          response.type === "basic" &&
          !range) {
        await cache.put(event.request, response.clone());
      }

      return response;

    } catch (error) {
      if (event.request.mode === "navigate") {
        return await cache.match("./index.html") ||
          Response.error();
      }

      return Response.error();
    }
  })());
});
