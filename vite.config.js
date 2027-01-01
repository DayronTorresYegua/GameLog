import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { gameSearchMiddleware } from './server/search.js'

function installSearch(server) {
  server.middlewares.use(gameSearchMiddleware)
}

export default defineConfig(({ mode }) => {
  let { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(mode, process.cwd(), 'VITE_')
  // Public client configuration for the official production deployment only.
  const officialRepo = process.env.VERCEL_GIT_REPO_OWNER?.toLowerCase() === 'dayrontorresyegua' &&
    process.env.VERCEL_GIT_REPO_SLUG?.toLowerCase() === 'mygamejourney'
  const official = mode === 'vercel' && process.env.VERCEL_ENV === 'production' &&
    (officialRepo || process.env.VERCEL_PROJECT_ID === 'prj_3TPThkSwRhRDPbwWjRMIlivD2aAL')
  if (official && !url && !key) {
    url = 'https://aoqtufdrhryndprupgxc.supabase.co'
    key = 'sb_publishable_C7_PlX1cjoD1seQNXPMhxg_O4hOpkqZ'
  }
  if (url || key) {
    if (!/^https:\/\/[\w.-]+$/.test(url || '') || !/^sb_publishable_[\w-]+$/.test(key || '')) {
      throw new Error('Configura la URL HTTPS de Supabase sin barra final y la clave pública sb_publishable_.')
    }
  }
  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url || ''),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(key || ''),
    },
    build: {
      // Keep even the smallest font subset on the same origin under font-src 'self'.
      assetsInlineLimit: 0,
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: 'supabase', test: /node_modules[\\/]@supabase/ }] } },
      },
    },
    plugins: [
      react(),
      {
        name: 'gamelog-search',
        configureServer: installSearch,
        configurePreviewServer: installSearch,
      },
    ],
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
  }
})
