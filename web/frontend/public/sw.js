const VERSION = "farmacare-pwa-v1";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const PUBLIC_DATA_CACHE = `${VERSION}-public-data`;
const DB_NAME = "farmacare-pwa-v1";
const DB_VERSION = 1;
const APP_SHELL = ["./", "./manifest.webmanifest", "./icons/farmacare-192.png", "./icons/farmacare-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("farmacare-pwa-") && ![STATIC_CACHE, PAGE_CACHE, PUBLIC_DATA_CACHE].includes(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET") return;
  const publicCatalog = /^\/(?:pharmacies|medications)(?:\/[^/]+)?\/?$/.test(url.pathname);
  if (publicCatalog) {
    event.respondWith((async () => {
      const cache = await caches.open(PUBLIC_DATA_CACHE);
      try {
        const response = await fetch(request);
        if (response.ok && response.type !== "opaque") await cache.put(request, response.clone());
        return response;
      } catch {
        return (await cache.match(request)) || Response.error();
      }
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  const isAsset = /\.(?:js|css|png|svg|webmanifest|woff2?)$/i.test(url.pathname);
  if (isAsset) {
    event.respondWith(caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) (await caches.open(PAGE_CACHE)).put(request, response.clone());
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match("./")) || Response.error();
      }
    })());
  }
});

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("adherence-outbox")) db.createObjectStore("adherence-outbox", { keyPath: "key" });
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function setDemoMode(demoMode) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("settings", "readwrite");
    tx.objectStore("settings").put({ key: "demoMode", value: Boolean(demoMode) });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function flushOutbox(api) {
  const db = await openDb();
  const tx = db.transaction(["adherence-outbox", "settings"], "readwrite");
  const outbox = tx.objectStore("adherence-outbox");
  const settings = tx.objectStore("settings");
  if (api) settings.put({ key: "adherenceApi", value: api });
  const settingRequest = settings.get("adherenceApi");
  const demoRequest = settings.get("demoMode");
  const itemsRequest = outbox.getAll();
  const [storedSetting, demoSetting, items] = await Promise.all([
    new Promise((resolve) => { settingRequest.onsuccess = () => resolve(settingRequest.result); settingRequest.onerror = () => resolve(null); }),
    new Promise((resolve) => { demoRequest.onsuccess = () => resolve(demoRequest.result); demoRequest.onerror = () => resolve(null); }),
    new Promise((resolve) => { itemsRequest.onsuccess = () => resolve(itemsRequest.result); itemsRequest.onerror = () => resolve([]); }),
  ]);
  await new Promise((resolve) => { tx.oncomplete = resolve; tx.onerror = resolve; });
  db.close();
  if (demoSetting?.value === true) return;
  const endpoint = api || storedSetting?.value;
  if (!endpoint) return;
  for (const item of items) {
    try {
      const response = await fetch(`${endpoint}/adherence`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) });
      if (response.ok || response.status === 409) await deleteOutboxItem(item.key);
      else if (response.status >= 500) throw new Error("server unavailable");
    } catch {
      throw new Error("sync pending");
    }
  }
}

function deleteOutboxItem(key) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("adherence-outbox", "readwrite");
      tx.objectStore("adherence-outbox").delete(key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
    request.onerror = () => reject(request.error);
  });
}

self.addEventListener("sync", (event) => {
  if (event.tag === "farmacare-adherence") event.waitUntil(flushOutbox());
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "SET_DEMO_MODE") event.waitUntil(setDemoMode(event.data.demoMode));
  if (event.data?.type === "FLUSH_OUTBOX") event.waitUntil(flushOutbox(event.data.adherenceApi));
});

self.addEventListener("push", (event) => {
  let payload = { title: "FarmaCare · Recordatorio de dosis", body: "Tienes un recordatorio pendiente.", url: "./#paciente/hoy" };
  try { if (event.data) payload = { ...payload, ...event.data.json() }; } catch { /* Keep the generic fallback. */ }
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: "./icons/farmacare-192.png",
    badge: "./icons/farmacare-192.png",
    data: { url: payload.url || "#paciente/hoy" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./#paciente/hoy", self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url.startsWith(self.registration.scope));
    if (existing) return existing.navigate(target).then(() => existing.focus());
    return self.clients.openWindow(target);
  }));
});
