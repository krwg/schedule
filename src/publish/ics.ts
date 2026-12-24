import type { CalendarConfig } from '../config/types'
import { buildBusyIntervals, effectiveUntil, shiftsToIcs } from '../engine/schedule'
import { REFRESH_HINT_HOURS } from './status'

function joinUrl(siteUrl: string, file: string) {
  return `${siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`}${file}`
}

export function buildIcsBody(cfg: CalendarConfig, nowMs = Date.now()) {
  return shiftsToIcs(buildBusyIntervals(cfg, nowMs), {
    name: cfg.profile.name,
    tzid: cfg.profile.timezone,
    calName: cfg.site.title,
    prodId: cfg.site.prodId,
    uidHost: cfg.site.uidHost,
    stampMs: nowMs,
    refreshHours: REFRESH_HINT_HOURS,
  })
}

export function buildIcsMeta(
  cfg: CalendarConfig,
  opts: { nowMs: number; eventCount: number; etag: string },
) {
  return {
    generatedAt: new Date(opts.nowMs).toISOString(),
    eventCount: opts.eventCount,
    from: cfg.pattern.from,
    until: effectiveUntil(cfg, opts.nowMs),
    etag: `"${opts.etag}"`,
    url: joinUrl(cfg.site.siteUrl, 'shifts.ics'),
    note: 'GitHub Pages sets Cache-Control; file regenerates on deploy/cron (~6h). Prefer REFRESH-INTERVAL in the ICS.',
  }
}
