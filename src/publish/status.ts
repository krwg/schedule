import type { CalendarConfig } from '../config/types'
import { activeShift, buildStatusIntervals, nextShift, todayInZone } from '../engine/schedule'


export const STATUS_API_VERSION = 1
export const REFRESH_HINT_HOURS = 6

export type StatusPayload = {
  version: number
  generatedAt: string
  timezone: string
  timezoneLabel: string
  today: string
  state: 'working' | 'off'
  title: string
  description: string
  ogTitle: string
  ogDescription: string
  current: { date: string; start: string; end: string } | null
  next: { date: string; start: string; end: string } | null
  url: string
  statusUrl: string
  refreshHintHours: number
}

function joinUrl(siteUrl: string, file: string) {
  return `${siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`}${file}`
}

export function buildStatusPayload(cfg: CalendarConfig, nowMs = Date.now()): StatusPayload {
  const shifts = buildStatusIntervals(cfg, nowMs)
  const current = activeShift(shifts, nowMs)
  const next = nextShift(shifts, nowMs)
  const today = todayInZone(cfg, nowMs)
  const titleName = cfg.site.title

  let title = titleName
  let description: string
  if (current?.kind === 'duty') {
    title = `On duty until ${current.end}`
    description = `On duty until ${current.end} (${cfg.profile.timezoneLabel}).`
  } else if (current) {
    title = `Working until ${current.end}`
    description = `Working until ${current.end} (${cfg.profile.timezoneLabel}).`
  } else if (next?.kind === 'duty') {
    title = 'Off duty'
    description = `Off duty. Next duty ${next.date} at ${next.start} (${cfg.profile.timezoneLabel}).`
  } else if (next) {
    title = 'Off duty'
    description = `Off duty. Next shift ${next.date} at ${next.start} (${cfg.profile.timezoneLabel}).`
  } else {
    description = `${cfg.site.description} ${cfg.profile.timezoneLabel}.`
  }

  const siteUrl = cfg.site.siteUrl
  return {
    version: STATUS_API_VERSION,
    generatedAt: new Date(nowMs).toISOString(),
    timezone: cfg.profile.timezone,
    timezoneLabel: cfg.profile.timezoneLabel,
    today,
    state: current ? 'working' : 'off',
    title,
    description,
    ogTitle: title === titleName ? title : `${title}, ${titleName}`,
    ogDescription: description,
    current: current ? { date: current.date, start: current.start, end: current.end } : null,
    next: next ? { date: next.date, start: next.start, end: next.end } : null,
    url: siteUrl,
    statusUrl: joinUrl(siteUrl, 'status.json'),
    refreshHintHours: REFRESH_HINT_HOURS,
  }
}

export function buildStatusSchema(cfg: CalendarConfig) {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: joinUrl(cfg.site.siteUrl, 'status.schema.json'),
    title: `${cfg.site.title} status API`,
    type: 'object',
    required: [
      'version',
      'generatedAt',
      'timezone',
      'today',
      'state',
      'title',
      'description',
      'ogTitle',
      'ogDescription',
    ],
    properties: {
      version: { type: 'integer', const: STATUS_API_VERSION },
      generatedAt: { type: 'string', format: 'date-time' },
      timezone: { type: 'string' },
      timezoneLabel: { type: 'string' },
      today: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
      state: { type: 'string', enum: ['working', 'off'] },
      title: { type: 'string' },
      description: { type: 'string' },
      ogTitle: { type: 'string' },
      ogDescription: { type: 'string' },
      current: {
        oneOf: [
          { type: 'null' },
          {
            type: 'object',
            required: ['date', 'start', 'end'],
            properties: {
              date: { type: 'string' },
              start: { type: 'string' },
              end: { type: 'string' },
            },
          },
        ],
      },
      next: {
        oneOf: [
          { type: 'null' },
          {
            type: 'object',
            required: ['date', 'start', 'end'],
            properties: {
              date: { type: 'string' },
              start: { type: 'string' },
              end: { type: 'string' },
            },
          },
        ],
      },
      url: { type: 'string', format: 'uri' },
      statusUrl: { type: 'string', format: 'uri' },
      refreshHintHours: { type: 'number' },
    },
  }
}

export function buildOgSnippet(payload: StatusPayload) {
  const title = payload.ogTitle.replace(/"/g, '&quot;')
  const description = payload.ogDescription.replace(/"/g, '&quot;')
  return `<!-- generated ${payload.generatedAt} status API v${STATUS_API_VERSION} -->
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta name="description" content="${description}" />
`
}
