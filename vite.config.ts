import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative base so the build can be hosted from any path (Netlify, GitHub Pages, a sub-folder).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    // three.js is large, but it sits in its own chunk that loads after the page has painted.
    chunkSizeWarningLimit: 1100,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
