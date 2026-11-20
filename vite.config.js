import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // pdfjs-dist worker is intentionally large; suppress the size warning.
    chunkSizeWarningLimit: 1500,
  },
  server: {
    watch: {
      ignored: [
        '**/backend/**',
        '**/data/**',
        '**/.git/**',
        '**/node_modules/**',
        '**/backend/data/**',
        '**/backend/uploads/**',
        '**/backend/venv/**',
        '**/*.json',
      ],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})

