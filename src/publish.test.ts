import { describe, expect, it } from 'vitest'
import { calendar } from './config/load'
import { applyIndexHtml } from './publish/html'
import { buildManifest } from './publish/pwa'
import { buildStatusPayload } from './publish/status'
import { buildIcsBody } from './publish/ics'
import { buildShifts, buildStatusIntervals, nextShift } from './engine/schedule'

describe('publish module', () => {
  it('builds status from the same engine as the site', () => {
    const now = Date.now()
    const payload = buildStatusPayload(calendar, now)
    const next = nextShift(buildStatusIntervals(calendar, now), now)
    expect(payload.version).toBe(1)
    expect(payload.url).toBe(calendar.site.siteUrl)
    expect(payload.next?.date ?? null).toBe(next?.date ?? null)
  })

  it('writes ICS UIDs from config', () => {
    const now = Date.now()
    const ics = buildIcsBody(calendar, now)
    const first = buildShifts(calendar, now)[0]
    if (first) expect(ics).toContain(`UID:${first.date}@${calendar.site.uidHost}`)
    expect(ics).toContain(`X-WR-CALNAME:${calendar.site.title}`)
  })

  it('derives the PWA manifest from site.basePath', () => {
    const manifest = buildManifest(calendar)
    expect(manifest.scope).toBe(calendar.site.basePath)
    expect(manifest.start_url.startsWith(calendar.site.basePath)).toBe(true)
  })

  it('fills index.html placeholders', () => {
    const html = applyIndexHtml('<title>{{SITE_TITLE}}</title><link href="{{BASE_PATH}}manifest.webmanifest">', calendar)
    expect(html).toContain(calendar.site.title)
    expect(html).toContain(calendar.site.basePath)
    expect(html).not.toContain('{{SITE_')
  })
})
