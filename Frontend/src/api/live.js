// Vigila la versión publicada por el backend y recarga los datasets cuando el
// admin edita contenido desde otro dispositivo o pestaña. No necesita Supabase
// en el frontend: la service role key sigue solo en el backend.

import { fetchContentVersion } from './client';
import { DATASET_NAMES, refreshDatasets } from './store';
import { syncDataModules } from './auth';

// La pestaña también comprueba al volver a primer plano, así que un intervalo
// de un minuto reduce consultas de metadatos sin retrasar el uso normal.
const CHECK_MS = 60000;
let lastVersion = null;
let timer = null;
let running = false;
let checking = false;
const onVisibility = () => { if (!document.hidden) checkVersion(); };

const onContentUpdated = (event) => {
  // El admin ya refrescó esta pestaña al guardar: solo actualizamos la marca.
  if (event?.detail?.version) lastVersion = event.detail.version;
};

async function checkVersion() {
  if (checking) return;
  checking = true;
  try {
    const version = await fetchContentVersion();
    if (lastVersion !== null && version !== lastVersion) {
      // El backend ya guardó el cambio: refrescamos y reconstruimos los arrays
      // vivos que usan las vistas, sin recargar la página ni perder la sesión.
      await refreshDatasets(DATASET_NAMES, { cacheVersion: version });
      await syncDataModules();
      if (typeof window !== 'undefined') {
        const { fetchLatestRelease } = await import('./client');
        const release = await fetchLatestRelease().catch(() => null);
        window.dispatchEvent(
          new CustomEvent('reloadex:content-updated', { detail: { version, release } }),
        );
      }
    }
    lastVersion = version;
  } catch {
    // Sin conexión: se reintenta en el próximo ciclo o al volver a la pestaña.
  } finally {
    checking = false;
  }
}

/** Arranca después de la hidratación inicial; idempotente si se llama dos veces. */
export function startVersionWatcher() {
  if (running || typeof window === 'undefined') return;
  running = true;
  checkVersion();
  timer = window.setInterval(checkVersion, CHECK_MS);
  window.addEventListener('focus', checkVersion);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('reloadex:content-updated', onContentUpdated);
}

export function stopVersionWatcher() {
  if (!running) return;
  running = false;
  if (timer) window.clearInterval(timer);
  timer = null;
  window.removeEventListener('focus', checkVersion);
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('reloadex:content-updated', onContentUpdated);
}
