import React from 'react'
import ReactDOM from 'react-dom/client'
import { loadBundledDatasets, loadDatasets } from './api/store'
import { startVersionWatcher } from './api/live'
import { hydrateFavorites } from './utils/favoritesStorage'
import { hydrateTeams } from './utils/teamStorage'
// Solo el subset latin: cubre á/é/í/ó/ú/ñ y evita ~450 KB de devanagari y latin-ext.
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-800.css'
import './index.css'

// El splash inline cubre el primer frame y ahora también la carga de datos desde
// la API. Los módulos de src/data/ leen del store de forma síncrona, así que la
// app NO se importa hasta que todos los datasets están hidratados.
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
  if (status) {
    status.textContent = 'NO SE PUDO CARGAR — CONECTA UNA VEZ O REVISA LA API'
    status.style.color = '#ff6b6b'
    status.style.fontSize = '0.8rem'
  }
}

const logo = splash?.querySelector('img')
const logoReady = logo?.decode ? logo.decode().catch(() => {}) : Promise.resolve()
const minVisible = new Promise((resolve) => window.setTimeout(resolve, 420))

// En Android el bridge nativo puede tardar o no responder justo después de una
// actualización. El arranque no debe depender de él: usamos el valor local y
// seguimos. Los datasets sí son obligatorios y ya tienen fallback offline.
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

// Si la API tarda o la caché local se bloquea, entramos con los snapshots que
// ya viajan dentro de la APK/PWA. El splash no debe quedarse en "Cargando".
const bootDatasets = async () => {
  const fromApi = await withBootTimeout(
    loadDatasets(reportProgress).then(() => true),
    12000,
    false,
  )
  if (fromApi) return

  console.warn('Datasets remotos lentos; usando copia local incluida en la app')
  const bundled = await withBootTimeout(
    loadBundledDatasets(reportProgress).then(() => true),
    8000,
    false,
  )
  if (!bundled) throw new Error('No se pudieron cargar los datos locales')
}

const boot = Promise.all([
  withBootTimeout(hydrateFavorites(), 1200, null),
  withBootTimeout(hydrateTeams(), 1200, null),
  bootDatasets(),
  withBootTimeout(logoReady, 1200, null),
  minVisible,
])

boot
  .then(async () => {
    // Importación dinámica: evita evaluar los módulos de datos antes de hidratar.
    const appModule = await withBootTimeout(import('./App.jsx'), 15000, null)
    if (!appModule?.default) throw new Error('No se pudo cargar la interfaz')
    const App = appModule.default
    ReactDOM.createRoot(document.getElementById('root')).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
    startVersionWatcher()
    fadeSplash()
  })
  .catch(showStartupError)

// En la APK todo ya está dentro del paquete: registrar el service worker solo
// añadiría copias de cada asset a CacheStorage. En PWA sí lo necesitamos.
const cap = window.Capacitor
const isNative = Boolean(cap && (cap.isNativePlatform?.() || cap.platform === 'android'))
if ('serviceWorker' in navigator && !isNative) {
  const register = () => navigator.serviceWorker.register('/sw.js').catch(() => { /* noop */ })
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(register, { timeout: 3000 })
    else window.setTimeout(register, 1500)
  })
}
