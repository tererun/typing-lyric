import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createFfmpegMiddleware } from './src/server/ffmpegMiddleware'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

function serveDictRaw(): Plugin {
  const dictDir = path.join(rootDir, 'public/dict')

  function middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = (req.url ?? '').split('?')[0] ?? ''
    if (!url.startsWith('/dict/')) {
      next()
      return
    }
    const name = path.basename(url)
    if (!name.endsWith('.dat.gz')) {
      next()
      return
    }
    const abs = path.join(dictDir, name)
    if (!abs.startsWith(dictDir) || !fs.existsSync(abs)) {
      next()
      return
    }
    const stat = fs.statSync(abs)
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'identity',
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
    })
    fs.createReadStream(abs).pipe(res)
  }

  return {
    name: 'kuromoji-dict-raw',
    configureServer(server) {
      server.middlewares.stack.unshift({
        route: '',
        handle: middleware,
      })
    },
    configurePreviewServer(server) {
      server.middlewares.stack.unshift({
        route: '',
        handle: middleware,
      })
    },
  }
}

function ffmpegPlugin(): Plugin {
  return {
    name: 'ffmpeg-encode',
    configureServer(server) {
      server.middlewares.use(createFfmpegMiddleware(rootDir))
    },
  }
}

export default defineConfig({
  plugins: [react(), serveDictRaw(), ffmpegPlugin()],
  resolve: {
    alias: {
      path: 'path-browserify',
    },
  },
  optimizeDeps: {
    include: ['kuromoji', 'async', 'doublearray', 'zlibjs'],
  },
  server: {
    port: 5173,
  },
})
