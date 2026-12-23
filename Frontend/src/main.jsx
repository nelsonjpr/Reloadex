import React from 'react'
import ReactDOM from 'react-dom/client'
import { loadBundledDatasets, loadDatasets } from './api/store'
import { fetchContentVersion } from './api/client'
import { syncDataModules } from './api/auth'
import { startVersionWatcher } from './api/live'
import { hydrateFavorites } from './utils/favoritesStorage'
import { hydrateTeams } from './utils/teamStorage'
import { hydrateCollectedCells } from './utils/zygardeProgressStorage'
// Solo el subset latin: cubre á/é/í/ó/ú/ñ y evita ~450 KB de devanagari y latin-ext.
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-800.css'
import './index.css'

// El splash inline cubre el primer frame. La app se hidrata primero con los
// snapshots que incluye el paquete; la API se consulta después, sin bloquear el
// inicio ni convertir un fallo de red en una pantalla inutilizable.
const splash = document.getElementById('app-splash')
const status = splash?.querySelector('span')

const fadeSplash = () => {
  if (!splash) return
  splash.style.transition = 'opacity 260ms ease'
  splash.style.opacity = '0'
  window.setTimeout(() => splash.remove(), 280)
}

const showStartupError = (error) => {
  console.error('No se pudo iniciar Reloadex:', error)
  if (splash) splash.setAttribute('aria-hidden', 'false')
  if (status) {
    status.textContent = 'NO SE PUDO CARGAR EL CATÁLOGO LOCAL'
    status.style.color = '#ff6b6b'
    status.style.fontSize = '0.78rem'
    status.style.letterSpacing = '0.06em'
    status.style.maxWidth = '82vw'
    status.style.textAlign = 'center'
    status.style.lineHeight = '1.5'

    const detail = document.createElement('small')
    detail.textContent = String(error?.message || 'Error desconocido').slice(0, 180)
    detail.style.cssText = 'position:relative;z-index:10;max-width:82vw;color:#a6abb5;font:12px/1.5 system-ui,sans-serif;text-align:center;overflow-wrap:anywhere'

    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Reintentar'
    retry.style.cssText = 'position:relative;z-index:10;margin-top:8px;padding:10px 18px;border:1px solid #ffffff24;border-radius:14px;background:#ffffff12;color:#fff;font:600 14px system-ui,sans-serif'
    retry.addEventListener('click', () => window.location.reload())

    splash?.append(detail, retry)
  }
}

const logo = splash?.querySelector('img')
const logoReady = logo?.decode ? logo.decode().catch(() => {}) : Promise.resolve()
const minVisible = new Promise((resolve) => window.setTimeout(resolve, 420))

// En Android el bridge nativo puede tardar o no responder justo después de una
// actualización. El arranque no debe depender de él: usamos el valor local y
// seguimos.
const withBootTimeout = (promise, ms, fallback) => {
  let timer = null
  return Promise.race([
    promise,
    new Promise((resolve) => {
      timer = window.setTimeout(() => resolve(fallback), ms)
    }),
  ]).finally(() => {
    if (timer !== null) window.clearTimeout(timer)
  })
}

const reportProgress = (loaded, total) => {
  if (status) status.textContent = `CARGANDO DATOS... ${loaded}/${total}`
}

// Los JSON incluidos en el paquete son la base fiable del arranque. La carga de
// estos archivos no toca red ni IndexedDB y permite abrir la app sin conexión.
const bootDatasets = async () => {
  // Los snapshots locales se leen desde el APK, pero en móviles modestos el
  // análisis de varios JSON puede tardar más de 10 s. Un timeout total fijo
  // convertía un arranque lento pero válido en un error permanente.
  await loadBundledDatasets(reportProgress)
}

// Refresca los datos publicados en segundo plano. Si la API no responde, la
// interfaz sigue usando los snapshots locales y el error solo queda en el log.
const refreshPublishedDatasets = async () => {
  try {
    // Versionamos la URL de cada dataset. Vercel y el propio teléfono pueden
    // reutilizar el JSON durante mucho tiempo; al publicar, el cambio de
    // content_version genera URLs nuevas sin purgas manuales del CDN.
    const cacheVersion = await fetchContentVersion()
    await loadDatasets(undefined, { cacheVersion })
    await syncDataModules()
  } catch (error) {
    console.warn('No se pudieron sincronizar los datos con la API; se conserva la copia local:', error)
  }
}

const boot = Promise.all([
  withBootTimeout(hydrateFavorites(), 1200, null),
  withBootTimeout(hydrateTeams(), 1200, null),
  withBootTimeout(hydrateCollectedCells(), 1200, null),
  bootDatasets(),
  withBootTimeout(logoReady, 1200, null),
  minVisible,
])

boot
  .then(async () => {
    // Importación dinámica: evita evaluar los módulos de datos antes de hidratar.
    // La importación es local. Dejar que termine evita fallos falsos en
    // dispositivos lentos; los errores reales siguen llegando al catch de boot.
    const appModule = await import('./App.jsx')
    if (!appModule?.default) throw new Error('No se pudo cargar la interfaz')
    const App = appModule.default
    ReactDOM.createRoot(document.getElementById('root')).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
    startVersionWatcher()
    fadeSplash()
    void refreshPublishedDatasets()
  })
  .catch(showStartupError)

// En la APK todo ya está dentro del paquete. En desarrollo tampoco se usa el
// service worker: su caché cache-first puede mezclar CSS/JS de distintas
// compilaciones de Vite y dejar la pantalla sin estilos.
const cap = window.Capacitor
const isNative = Boolean(cap && (cap.isNativePlatform?.() || cap.platform === 'android'))
if ('serviceWorker' in navigator && !isNative && import.meta.env.DEV) {
  const removeDevWorker = async () => {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations()
      const appWorkers = registrations.filter((registration) =>
        [registration.active, registration.waiting, registration.installing]
          .some((worker) => worker && new URL(worker.scriptURL).pathname === '/sw.js'),
      )
      if (!appWorkers.length) return
      await Promise.all(appWorkers.map((registration) => registration.unregister()))
      if (navigator.serviceWorker.controller && !sessionStorage.getItem('reloadex-dev-worker-removed')) {
        sessionStorage.setItem('reloadex-dev-worker-removed', '1')
        window.location.reload()
      }
      sessionStorage.removeItem('reloadex-dev-worker-removed')
    } catch {
      // La interfaz sigue arrancando aunque el navegador bloquee el registro.
    }
  }
  window.addEventListener('load', removeDevWorker, { once: true })
} else if ('serviceWorker' in navigator && !isNative && import.meta.env.PROD) {
  const register = () => navigator.serviceWorker.register('/sw.js').catch(() => { /* noop */ })
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(register, { timeout: 3000 })
    else window.setTimeout(register, 1500)
  })
}
