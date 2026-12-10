import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Any call to /api goes to Spring Boot, so no CORS problems
    proxy: { '/api': 'http://localhost:8080' },
  },
})