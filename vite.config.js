import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { gameSearchMiddleware } from './server/search.js'

function installSearch(server) {
  server.middlewares.use(gameSearchMiddleware)
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'gamelog-search',
      configureServer: installSearch,
      configurePreviewServer: installSearch,
    },
  ],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
})
