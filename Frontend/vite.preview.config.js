import { defineConfig } from 'vite'
import base from './vite.config.js'

// Configuración temporal SOLO para previsualizar en local sin tocar la API.
export default defineConfig({
  ...base,
  server: {
    proxy: {
      '/api': {
        target: 'https://reloadex-2whk.vercel.app',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
