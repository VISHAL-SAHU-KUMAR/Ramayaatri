const databaseName = "ramayaatri-offline-v1";
const recordStoreName = "records";

let databasePromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (!("indexedDB" in globalThis)) return Promise.resolve(null);
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(recordStoreName)) {
          request.result.createObjectStore(recordStoreName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Unable to open local IndexedDB storage."));
      request.onblocked = () => reject(new Error("Local storage upgrade is blocked by another Ramayaatri tab."));
    });
  }
  return databasePromise;
}

export async function hydrateOfflineStorage(localKeys: string[]): Promise<void> {
  try {
    const database = await openDatabase();
    if (!database) return;
    await Promise.all(localKeys.map(async (key) => {
      if (localStorage.getItem(key) !== null) return;
      const value = await new Promise<unknown>((resolve, reject) => {
        const request = database.transaction(recordStoreName, "readonly").objectStore(recordStoreName).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error(`Unable to restore ${key} from IndexedDB.`));
      });
      if (value !== undefined) localStorage.setItem(key, JSON.stringify(value));
    }));
  } catch (error) {
    console.warn("IndexedDB restore failed; Ramayaatri will use its localStorage fallback.", error);
  }
}

export async function saveOfflineRecord(key: string, value: unknown): Promise<void> {
  const database = await openDatabase();
  if (!database) throw new Error("IndexedDB is unavailable in this browser.");
  await new Promise<void>((resolve, reject) => {
    const request = database.transaction(recordStoreName, "readwrite").objectStore(recordStoreName).put(value, key);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`Unable to save ${key} to IndexedDB.`));
  });
}
