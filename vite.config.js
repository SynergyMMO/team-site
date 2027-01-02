import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createReadStream, statSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// The cosmetic viewer is a static app kept beside its page, so Vite has to serve and copy it.
function cosmeticViewerApp() {
  const source = fileURLToPath(new URL('./src/pages/CosmeticViewer/cosmetic-viewer-app', import.meta.url))
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' }
  let outDir
  return {
    name: 'cosmetic-viewer-app',
    configResolved(config) {
      if (config.command === 'build') outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use('/cosmetic-viewer-app', (req, res, next) => {
        const file = join(source, req.url.split('?')[0])
        const type = types[extname(file)]
        if (!type || !file.startsWith(source + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return next()
        res.setHeader('Content-Type', type)
        createReadStream(file).pipe(res)
      })
    },
    async closeBundle() {
      if (outDir) await cp(source, join(outDir, 'cosmetic-viewer-app'), { recursive: true })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), cosmeticViewerApp()],
  base: '/',
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', '@tanstack/react-query'],
  },
  server: {
    proxy: {
      '/database': {
        target: 'https://adminpage.hypersmmo.workers.dev/admin',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/database/, '/database'),
      },
      '/api/streamers': {
        target: 'https://twitch-api.hypersmmo.workers.dev',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api\/streamers/, '/api/streamers'),
      },
    },
  },
  build: {
    target: 'esnext',
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          query: ['@tanstack/react-query'],
          jszip: ['jszip'],
        },
        // Keep chunk names readable while leaving enough hash space as the app grows.
        entryFileNames: 'js/[name].[hash:7].js',
        chunkFileNames: 'js/[name].[hash:7].js',
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.');
          const ext = info[info.length - 1];
          if (/png|jpe?g|gif|svg|webp/i.test(ext)) {
            return `images/[name].[hash:6][extname]`;
          } else if (/woff|woff2|ttf|otf|eot/i.test(ext)) {
            return `fonts/[name].[hash:6][extname]`;
          } else if (ext === 'css') {
            return `css/[name].[hash:6][extname]`;
          }
          return `[name].[hash:6][extname]`;
        },
      },
    },
    assetsInlineLimit: 4096,
    reportCompressedSize: true,
    chunkSizeWarningLimit: 500,
    sourcemap: false,
  },
}))
