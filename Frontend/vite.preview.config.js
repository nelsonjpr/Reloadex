import { defineConfig } from 'vite'
import base from './vite.config.js'

// Configuración temporal SOLO para previsualizar en local sin tocar la API.
const apiProxy = {
  '/api': {
    target: 'https://reloadex-2whk.vercel.app',
    changeOrigin: true,
    secure: true,
  },
}

export default defineConfig({
  ...base,
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
})
