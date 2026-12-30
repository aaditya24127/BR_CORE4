import { defineConfig, loadEnv } from 'vite'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { PreviewServer, ViteDevServer } from 'vite'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (env.OLLAMA_MODEL) process.env.OLLAMA_MODEL = env.OLLAMA_MODEL
  async function local(server: ViteDevServer | PreviewServer) {
    if (!env.VITE_SUPABASE_URL) {
      const { api } = await import('./server/local.ts')
      server.middlewares.use('/api', api())
    }
  }
  return {
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [{ name: 'drag-and-drop', test: /node_modules[\\/](?:@dnd-kit|@preact)[\\/]/ }],
          },
        },
      },
    },
    resolve: { alias: { '@': process.cwd() + '/src' } },
    plugins: [
      react(),
      tailwind(),
      { name: 'local-projects', configureServer: local, configurePreviewServer: local },
    ],
    server: {
      host: '127.0.0.1',
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/.local/**',
          '**/*.sqlite*',
          '**/.dev.vars*',
        ],
      },
    },
    optimizeDeps: { exclude: ['node-llama-cpp'] },
  }
})
