import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Адреса страниц обычные (/sos), поэтому ассеты от корня.
// В разработке /api проксируется на локальный сервер (npm run dev:api).
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: { proxy: { '/api': 'http://localhost:8787' } },
  preview: { proxy: { '/api': 'http://localhost:8787' } },
})
