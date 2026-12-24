/// <reference types="vitest/config" />
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import type { CalendarConfig } from './src/config/types'
import { validateCalendar } from './src/config/validate'
import { applyIndexHtml } from './src/publish/html'

const root = dirname(fileURLToPath(import.meta.url))
const configPath = join(root, 'calendar.config.json')

function readCalendar() {
  return JSON.parse(readFileSync(configPath, 'utf8')) as CalendarConfig
}

function readBody(req: IncomingMessage) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: string, type = 'application/json') {
  res.statusCode = status
  res.setHeader('Content-Type', type)
  res.end(body)
}

const calendar = readCalendar()

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'calendar-index-html',
      transformIndexHtml(html) {
        if (!html.includes('{{SITE_')) return html
        const cfg = readCalendar()
        const next = applyIndexHtml(
          html,
          process.env.VITE_LAUNCHER_SITE === '1'
            ? { ...cfg, site: { ...cfg.site, basePath: './' } }
            : cfg,
        )
        if (next.includes('{{SITE_') || next.includes('{{BASE_PATH}}') || next.includes('{{OG_')) {
          throw new Error('index.html still contains calendar placeholders after config apply')
        }
        return next
      },
    },
    {
      name: 'calendar-config-api',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const url = req.url?.split('?')[0] ?? ''
          if (!url.endsWith('/__calendar-config')) return next()
          if (req.method === 'GET') {
            send(res, 200, readFileSync(configPath, 'utf8'))
            return
          }
          if (req.method === 'PUT') {
            try {
              const parsed = JSON.parse(await readBody(req)) as CalendarConfig
              const issues = validateCalendar(parsed)
              if (issues.length) {
                send(res, 400, issues.map((i) => `${i.path}: ${i.message}`).join('\n'), 'text/plain')
                return
              }
              writeFileSync(configPath, `${JSON.stringify(parsed, null, 2)}\n`)
              send(res, 200, JSON.stringify({ ok: true }))
            } catch (error) {
              send(res, 400, error instanceof Error ? error.message : 'invalid config', 'text/plain')
            }
            return
          }
          next()
        })
      },
    },
  ],
  base: process.env.VITE_LAUNCHER_SITE === '1' ? './' : calendar.site.basePath,
  server: {
    watch: {
      ignored: ['**/launcher/target/**', '**/launcher/src-tauri/target/**', '**/launcher/node_modules/**', '**/launcher/dist/**'],
    },
  },
  build: {
    outDir: process.env.VITE_LAUNCHER_SITE === '1' ? 'dist-launcher-site' : 'dist',
    rollupOptions: {
      input: {
        main: join(root, 'index.html'),
        setup: join(root, 'setup.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
