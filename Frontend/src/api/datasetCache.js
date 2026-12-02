// Caché de datasets para uso sin conexión.
// Orden de preferencia al arrancar: API (datos editados) -> IndexedDB (última
// versión vista) -> snapshot local incluido en el bundle de la APK/PWA.

const DB_NAME = 'reloadex-offline';
const STORE = 'datasets';
const DB_VERSION = 1;

let dbPromise = null;

function openDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB no disponible'));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('No se pudo abrir la caché'));
      request.onblocked = () => reject(new Error('La caché está bloqueada'));
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

export async function readCachedDataset(name) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const request = transaction.objectStore(STORE).get(name);
    request.onsuccess = () => resolve(request.result?.document ?? null);
    request.onerror = () => reject(request.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function writeCachedDataset(name, document) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).put(
      { name, document, updatedAt: Date.now() },
      name,
    );
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Escritura cancelada'));
  });
}

/** Copia original generada por scripts/copyOfflineData.mjs en dist/datasets. */
export async function readBundledDataset(name) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const url = `${base}/datasets/${encodeURIComponent(name)}.json`;
  // En desarrollo el snapshot cambia con el backend y debe leerse fresco;
  // en producción puede aprovechar la caché versionada del paquete.
  const response = await fetch(url, {
    cache: import.meta.env.DEV ? 'no-cache' : 'force-cache',
  });
  if (!response.ok) throw new Error(`Snapshot local no disponible (${response.status})`);
  // Algunos WebView/OEM sirven los JSON locales como text/plain u octet-stream.
  // El MIME no demuestra que el contenido esté mal: validamos el JSON real.
  try {
    return await response.json();
  } catch (error) {
    const contentType = response.headers.get('content-type') || 'MIME desconocido';
    throw new Error(`Snapshot ${name}.json inválido (${contentType}): ${error?.message || 'JSON ilegible'}`);
  }
}
