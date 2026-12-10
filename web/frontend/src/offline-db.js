const DB_NAME = "farmacare-pwa-v1";
const DB_VERSION = 1;
const OUTBOX = "adherence-outbox";

function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("IndexedDB no está disponible."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OUTBOX)) db.createObjectStore(OUTBOX, { keyPath: "key" });
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function enqueueAdherence({ prescriptionId, scheduledAt, status, notes = "" }) {
  const db = await openDb();
  const item = {
    key: `${prescriptionId}::${new Date(scheduledAt).toISOString()}`,
    prescriptionId,
    scheduledAt: new Date(scheduledAt).toISOString(),
    status,
    notes,
    queuedAt: new Date().toISOString(),
  };
  await new Promise((resolve, reject) => {
    const tx = db.transaction(OUTBOX, "readwrite");
    tx.objectStore(OUTBOX).put(item);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return item;
}

export async function pendingAdherence() {
  const db = await openDb();
  const items = await new Promise((resolve, reject) => {
    const request = db.transaction(OUTBOX).objectStore(OUTBOX).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return items;
}

export async function removePendingAdherence(key) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(OUTBOX, "readwrite");
    tx.objectStore(OUTBOX).delete(key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
