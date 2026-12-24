import type { CalendarConfig } from '@calendar/config/types'
import { buildIcsBody } from '@calendar/publish/ics'
import { buildManifest, buildServiceWorker } from '@calendar/publish/pwa'
import { buildStatusPayload } from '@calendar/publish/status'
import { publishReadme } from './factory'

export function siteFiles(cfg: CalendarConfig): Record<string, string> {
  const nowMs = Date.now()
  const files: Record<string, string> = {
    'calendar.config.json': `${JSON.stringify(cfg, null, 2)}\n`,
    'status.json': `${JSON.stringify(buildStatusPayload(cfg, nowMs), null, 2)}\n`,
    'README.md': publishReadme(cfg),
    '.nojekyll': '',
  }
  if (cfg.features.ics) files['shifts.ics'] = buildIcsBody(cfg, nowMs)
  if (cfg.features.pwa) {
    files['manifest.webmanifest'] = `${JSON.stringify(buildManifest(cfg), null, 2)}\n`
    files['sw.js'] = buildServiceWorker(cfg)
  }
  return files
}
