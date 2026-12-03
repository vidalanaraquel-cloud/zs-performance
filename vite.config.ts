import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// "base: './'" permite publicar a app em github.io/zs-performance/
export default defineConfig({
  plugins: [react()],
  base: './',
})
