import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    // Chunk splitting agresivo
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor': ['react', 'react-dom'],
          'motion': ['framer-motion'],
          'icons': ['lucide-react'],
        }
      }
    },
    // Usar esbuild para minificación (más rápido y ya incluido)
    minify: 'esbuild',
    // Chunks más pequeños
    chunkSizeWarningLimit: 500,
  },
  // JSON tree shaking
  json: {
    stringify: true
  }
})
