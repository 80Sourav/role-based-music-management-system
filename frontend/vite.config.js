import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Keep the browser on one origin so Express can set its login cookies.
const proxy = { '/api': 'http://localhost:3000' }

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
