import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// BASE_PATH is set by the GitHub Pages workflow to "/<repo>/" for project pages.
// The in-browser demo database (PGlite, ~16 MB of wasm) is only bundled when no Supabase
// project is configured or VITE_DEMO=1, so production deploys stay small.
export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), 'VITE_') }
  const demoBuild = env.VITE_DEMO === '1' || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY
  return {
  base: process.env.BASE_PATH || '/',
  define: { __DEMO_BUILD__: JSON.stringify(demoBuild) },
  plugins: [react()],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { target: 'es2022' },
  }
})
