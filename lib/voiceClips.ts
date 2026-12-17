/**
 * Saved meow recordings. Audio is too big for localStorage, so the blobs live in IndexedDB
 * (on this device only); the small metadata lives on the SavedCat (`voices`).
 */
const DB_NAME = "catalk";
const STORE = "clips";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("indexedDB unavailable"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function putClip(id: string, blob: Blob): Promise<void> {
  await run("readwrite", (s) => s.put(blob, id));
}

export async function getClip(id: string): Promise<Blob | undefined> {
  return (await run<Blob>("readonly", (s) => s.get(id))) ?? undefined;
}

export async function deleteClips(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await run("readwrite", (s) => {
    ids.forEach((id) => s.delete(id));
  });
}

export async function clearClips(): Promise<void> {
  await run("readwrite", (s) => s.clear());
}
