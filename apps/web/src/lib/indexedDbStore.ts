// ---------------------------------------------------------------------------
// e-Jataka - IndexedDB Persistence Mirror
// Mirrors critical datasets to IndexedDB (unlimited storage) while keeping
// localStorage as a synchronous read cache for instant offline rendering.
// ---------------------------------------------------------------------------

const DB_NAME = "ejataka-offline-db";
const DB_VERSION = 1;
const STORE_NAME = "kv";

const MIRRORED_KEYS = [
  "ejataka-birth-profiles",
  "ejataka-birth-profiles-tombstones",
  "ejataka-matrimony-books",
  "ejataka-matrimony-books-tombstones",
  "ejataka-settings",
  "ejataka-consultation-notes-v1",
  "ejataka-workspace-presets-v1",
] as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error("Failed to open IndexedDB"));
    };
  });

  return dbPromise;
}

export async function idbSet(key: string, value: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful no-op in restricted/private contexts
  }
}

export async function idbGet(key: string): Promise<string | null> {
  try {
    const db = await openDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

/**
 * Writes to localStorage synchronously (ignoring QuotaExceededError) and
 * mirrors asynchronously to IndexedDB for durable, high-capacity storage.
 */
export function writeMirroredStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // If localStorage hits ~5MB limit, IndexedDB still preserves full data
  }
  void idbSet(key, value);
}

/**
 * On startup, restores any missing localStorage keys from IndexedDB
 * (protects against iOS Safari 7-day localStorage eviction) and seeds
 * IndexedDB if localStorage already has data.
 */
export async function hydrateStorageFromIndexedDb(): Promise<void> {
  if (typeof window === "undefined") return;
  let restoredProfiles = false;
  let restoredMatrimony = false;

  for (const key of MIRRORED_KEYS) {
    let localVal: string | null = null;
    try {
      localVal = localStorage.getItem(key);
    } catch { }

    if (localVal === null) {
      const idbVal = await idbGet(key);
      if (idbVal !== null) {
        try {
          localStorage.setItem(key, idbVal);
        } catch { }
        if (key === "ejataka-birth-profiles") restoredProfiles = true;
        if (key === "ejataka-matrimony-books") restoredMatrimony = true;
      }
    } else {
      // Seed IndexedDB if not yet mirrored
      const idbVal = await idbGet(key);
      if (idbVal === null) {
        void idbSet(key, localVal);
      }
    }
  }

  if (restoredProfiles) {
    window.dispatchEvent(new CustomEvent("ejataka-profiles-changed"));
  }
  if (restoredMatrimony) {
    window.dispatchEvent(new CustomEvent("ejataka-matrimony-books-changed"));
  }
}
