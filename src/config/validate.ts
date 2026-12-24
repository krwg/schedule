import type { CalendarConfig, LocalizedText, ScheduleFile } from './types'
import { isLang, LANGS } from './langs'
import { isWorkStartDate, patternKind } from '../engine/patterns'

const YMD = /^\d{4}-\d{2}-\d{2}$/
const HM = /^([01]\d|2[0-3]):[0-5]\d$/
const PREFIX = /^[a-z][a-z0-9._-]{0,40}$/i
const UID_HOST = /^[a-z0-9][a-z0-9.-]{0,62}$/i
const COLOR = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const MARK_ID = /^[a-z][a-z0-9._-]{0,40}$/i

const PATTERN_TYPES = new Set([
  '2/2',
  '5/2',
  '6/1',
  '1/1',
  '1/2',
  '1/3',
  '2/1',
  '3/3',
  '4/2',
  '4/3',
  '7/7',
  '14/14',
  '15/15',
  'cycle',
  'weekdays',
  'dates',
])

function hasLocalizedText(value: LocalizedText | undefined) {
  if (typeof value === 'string') return value.trim().length > 0
  if (!value || typeof value !== 'object') return false
  return Object.values(value).some((part) => typeof part === 'string' && part.trim().length > 0)
}

function isValidYmd(ymd: string) {
  if (!YMD.test(ymd)) return false
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d!))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d
}

export type ScheduleValidationIssue = {
  path: string
  message: string
}


export function validateSchedule(cfg: ScheduleFile): ScheduleValidationIssue[] {
  const issues: ScheduleValidationIssue[] = []

  if (!cfg.meta || typeof cfg.meta.version !== 'number' || typeof cfg.meta.demo !== 'boolean') {
    issues.push({ path: 'meta', message: 'meta.version (number) and meta.demo (boolean) required' })
  }

  const profile = cfg.profile
  if (!profile?.name || !profile.timezone || !profile.timezoneLabel) {
    issues.push({ path: 'profile', message: 'name, timezone, timezoneLabel required' })
  }
  if (profile?.github != null && profile.github !== '' && typeof profile.github !== 'string') {
    issues.push({ path: 'profile.github', message: 'github must be a string when present' })
  }
  if (profile && !hasLocalizedText(profile.headline)) {
    issues.push({ path: 'profile.headline', message: 'headline string or localized object required' })
  }
  for (const [i, link] of (profile?.links ?? []).entries()) {
    if (!link?.id || !link.url || !link.label) {
      issues.push({ path: `profile.links[${i}]`, message: 'id, url and label required' })
    } else if (!isHttpUrl(link.url) && !link.url.startsWith('tg:') && !link.url.startsWith('mailto:')) {
      issues.push({ path: `profile.links[${i}].url`, message: 'must be http(s), tg: or mailto:' })
    }
  }

  const p = cfg.pattern
  if (!p) {
    issues.push({ path: 'pattern', message: 'pattern required' })
    return issues
  }

  if (!PATTERN_TYPES.has(p.type)) {
    issues.push({ path: 'pattern.type', message: `unknown pattern type ${JSON.stringify(p.type)}` })
  }
  const kind = patternKind(p)
  if (kind === 'cycle') {
    if (!Number.isInteger(p.workDays) || p.workDays < 1) {
      issues.push({ path: 'pattern.workDays', message: 'must be integer >= 1' })
    }
    if (!Number.isInteger(p.offDays) || p.offDays < 1) {
      issues.push({ path: 'pattern.offDays', message: 'must be integer >= 1' })
    }
  }
  if (kind === 'weekdays') {
    const days = p.weekdays ?? (p.type === '6/1' ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4])
    if (!days.length || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      issues.push({ path: 'pattern.weekdays', message: 'weekdays must be integers 0 (Mon) … 6 (Sun)' })
    }
  }
  if (kind === 'dates') {
    if (!Array.isArray(p.workDates) || p.workDates.length === 0) {
      issues.push({ path: 'pattern.workDates', message: 'irregular roster needs at least one work date' })
    } else {
      for (const ymd of p.workDates) {
        if (!isValidYmd(ymd)) {
          issues.push({ path: 'pattern.workDates', message: `invalid date ${JSON.stringify(ymd)}` })
        }
      }
    }
  }
  for (const key of ['anchorDate', 'from', 'until'] as const) {
    if (!isValidYmd(p[key])) {
      issues.push({ path: `pattern.${key}`, message: `invalid date ${JSON.stringify(p[key])}` })
    }
  }
  for (const key of ['start', 'end'] as const) {
    if (!HM.test(p[key])) {
      issues.push({ path: `pattern.${key}`, message: `invalid HH:mm ${JSON.stringify(p[key])}` })
    }
  }
  if (isValidYmd(p.from) && isValidYmd(p.until) && !(p.from < p.until)) {
    issues.push({ path: 'pattern.until', message: 'until must be after from' })
  }
  if (kind === 'cycle' && isValidYmd(p.anchorDate) && isValidYmd(p.from) && isValidYmd(p.until)) {
    if (p.anchorDate < p.from || p.anchorDate >= p.until) {
      issues.push({
        path: 'pattern.anchorDate',
        message: 'anchorDate should lie within [from, until)',
      })
    }
  }

  if (cfg.settings?.weekStartsOn !== 0 && cfg.settings?.weekStartsOn !== 1) {
    issues.push({ path: 'settings.weekStartsOn', message: 'must be 0 (Sun) or 1 (Mon)' })
  }
  if (cfg.settings?.languages) {
    if (!cfg.settings.languages.length || cfg.settings.languages.some((lang) => !isLang(lang))) {
      issues.push({ path: 'settings.languages', message: `languages must be a non-empty subset of ${LANGS.join(', ')}` })
    }
  }
  if (cfg.settings?.themes) {
    const ok = cfg.settings.themes.every((theme) => theme === 'auto' || theme === 'light' || theme === 'dark')
    if (!cfg.settings.themes.length || !ok) {
      issues.push({ path: 'settings.themes', message: 'themes must be a non-empty subset of auto, light, dark' })
    }
  }
  if (cfg.settings?.holidayPack && !['custom', 'none', 'us', 'eu', 'ru'].includes(cfg.settings.holidayPack)) {
    issues.push({ path: 'settings.holidayPack', message: 'holidayPack must be custom, none, us, eu or ru' })
  }

  const overrides = cfg.timeOverrides ?? {}
  for (const [ymd, times] of Object.entries(overrides)) {
    if (!isValidYmd(ymd)) {
      issues.push({ path: `timeOverrides.${ymd}`, message: 'key must be YYYY-MM-DD' })
      continue
    }
    if (!HM.test(times?.start ?? '')) {
      issues.push({ path: `timeOverrides.${ymd}.start`, message: 'invalid HH:mm' })
    }
    if (!HM.test(times?.end ?? '')) {
      issues.push({ path: `timeOverrides.${ymd}.end`, message: 'invalid HH:mm' })
    }
    if (ymd < p.from || ymd >= p.until) {
      issues.push({
        path: `timeOverrides.${ymd}`,
        message: 'override outside pattern.from…until',
      })
    }
    if (!isWorkStartDate(cfg, ymd)) {
      issues.push({
        path: `timeOverrides.${ymd}`,
        message: 'override on a non-work-start day (roster drift)',
      })
    }
    if (times?.start === p.start && times?.end === p.end) {
      issues.push({
        path: `timeOverrides.${ymd}`,
        message: 'redundant override equals default pattern times',
      })
    }
  }

  const duties = cfg.duties ?? []
  const seenDuty = new Set<string>()
  for (const [i, duty] of duties.entries()) {
    const path = `duties[${i}]`
    if (!isValidYmd(duty?.date ?? '')) {
      issues.push({ path: `${path}.date`, message: 'invalid date' })
      continue
    }
    if (!HM.test(duty?.start ?? '')) {
      issues.push({ path: `${path}.start`, message: 'invalid HH:mm' })
    }
    if (!HM.test(duty?.end ?? '')) {
      issues.push({ path: `${path}.end`, message: 'invalid HH:mm' })
    }
    if (duty.date < p.from || duty.date >= p.until) {
      issues.push({ path: `${path}.date`, message: 'duty outside pattern.from…until' })
    }
    if (seenDuty.has(duty.date)) {
      issues.push({ path, message: `duplicate duty date ${duty.date}` })
    }
    seenDuty.add(duty.date)
  }

  for (const [i, absence] of (cfg.absences ?? []).entries()) {
    const path = `absences[${i}]`
    if (!isValidYmd(absence?.date ?? '')) {
      issues.push({ path: `${path}.date`, message: 'invalid date' })
      continue
    }
    if (absence.kind !== 'sick' && absence.kind !== 'vacation') {
      issues.push({ path: `${path}.kind`, message: 'kind must be sick or vacation' })
    }
    if (absence.date < p.from || absence.date >= p.until) {
      issues.push({ path: `${path}.date`, message: 'absence outside pattern.from…until' })
    }
  }

  const marks = cfg.marks ?? []
  const markIds = new Set<string>()
  for (const [i, mark] of marks.entries()) {
    const path = `marks[${i}]`
    if (!MARK_ID.test(mark?.id ?? '')) {
      issues.push({ path: `${path}.id`, message: 'use a short id, e.g. event' })
    } else if (markIds.has(mark.id)) {
      issues.push({ path, message: `duplicate mark id ${mark.id}` })
    }
    markIds.add(mark?.id ?? '')
    if (!COLOR.test(mark?.color ?? '')) {
      issues.push({ path: `${path}.color`, message: 'color must be #RGB or #RRGGBB' })
    }
    if (!hasLocalizedText(mark?.label)) {
      issues.push({ path: `${path}.label`, message: 'label string or localized object required' })
    }
  }

  for (const [i, event] of (cfg.events ?? []).entries()) {
    const path = `events[${i}]`
    if (!isValidYmd(event?.date ?? '')) {
      issues.push({ path: `${path}.date`, message: 'invalid date' })
      continue
    }
    if (!markIds.has(event?.mark ?? '')) {
      issues.push({ path: `${path}.mark`, message: 'mark must match marks[].id' })
    }
    if (event.title != null && !hasLocalizedText(event.title)) {
      issues.push({ path: `${path}.title`, message: 'title must be a string or localized object' })
    }
    if (event.start != null && !HM.test(event.start)) {
      issues.push({ path: `${path}.start`, message: 'invalid HH:mm' })
    }
    if (event.end != null && !HM.test(event.end)) {
      issues.push({ path: `${path}.end`, message: 'invalid HH:mm' })
    }
    if (event.date < p.from || event.date >= p.until) {
      issues.push({ path: `${path}.date`, message: 'event outside pattern.from…until' })
    }
  }

  return issues
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}


export function validateCalendar(cfg: CalendarConfig): ScheduleValidationIssue[] {
  const issues = validateSchedule(cfg)
  const site = cfg.site

  if (!site) {
    issues.push({ path: 'site', message: 'site block required' })
    return issues
  }

  for (const key of ['title', 'shortName', 'description', 'storagePrefix', 'icsFileName', 'prodId', 'uidHost', 'themeColor', 'ogImage'] as const) {
    if (!site[key] || typeof site[key] !== 'string') {
      issues.push({ path: `site.${key}`, message: 'non-empty string required' })
    }
  }
  if (site.basePath !== '/' && !(site.basePath?.startsWith('/') && site.basePath.endsWith('/'))) {
    issues.push({ path: 'site.basePath', message: 'must be "/" or a path with leading and trailing slashes' })
  }
  if (!site.siteUrl?.endsWith('/')) {
    issues.push({ path: 'site.siteUrl', message: 'must end with /' })
  }
  if (site.siteUrl && !isHttpUrl(site.siteUrl)) {
    issues.push({ path: 'site.siteUrl', message: 'must be an http(s) URL' })
  }
  if (site.repoUrl && !isHttpUrl(site.repoUrl)) {
    issues.push({ path: 'site.repoUrl', message: 'must be an http(s) URL' })
  }
  if (site.storagePrefix && !PREFIX.test(site.storagePrefix)) {
    issues.push({ path: 'site.storagePrefix', message: 'use a short identifier, e.g. kogda' })
  }
  if (site.uidHost && !UID_HOST.test(site.uidHost)) {
    issues.push({ path: 'site.uidHost', message: 'must be a host-like token for ICS UIDs' })
  }
  if (site.icsFileName && !site.icsFileName.endsWith('.ics')) {
    issues.push({ path: 'site.icsFileName', message: 'must end with .ics' })
  }

  const features = cfg.features
  if (!features) {
    issues.push({ path: 'features', message: 'features block required' })
  } else {
    for (const key of ['seasons', 'holidays', 'pwa', 'ics'] as const) {
      if (typeof features[key] !== 'boolean') {
        issues.push({ path: `features.${key}`, message: 'boolean required' })
      }
    }
  }

  if (!Array.isArray(cfg.holidays)) {
    issues.push({ path: 'holidays', message: 'array required (use [] to disable marks)' })
  } else {
    const seen = new Set<string>()
    for (const [i, h] of cfg.holidays.entries()) {
      const path = `holidays[${i}]`
      if (!h?.id || !hasLocalizedText(h.title)) {
        issues.push({ path, message: 'id and title required' })
      }
      if (h?.date) {
        if (!isValidYmd(h.date)) {
          issues.push({ path: `${path}.date`, message: 'invalid date' })
        }
      } else {
        if (!Number.isInteger(h?.month) || (h.month ?? 0) < 1 || (h.month ?? 0) > 12) {
          issues.push({ path: `${path}.month`, message: 'month must be 1–12' })
        }
        if (!Number.isInteger(h?.day) || (h.day ?? 0) < 1 || (h.day ?? 0) > 31) {
          issues.push({ path: `${path}.day`, message: 'day must be 1–31' })
        }
      }
      if (h?.mark !== 'tree' && h?.mark !== 'spark') {
        issues.push({ path: `${path}.mark`, message: 'mark must be "tree" or "spark"' })
      }
      const key = h?.date ?? `${h?.month}-${h?.day}`
      if (seen.has(key)) issues.push({ path, message: `duplicate holiday ${key}` })
      seen.add(key)
    }
  }

  return issues
}

export function assertCalendar(cfg: CalendarConfig) {
  const issues = validateCalendar(cfg)
  if (issues.length) {
    const detail = issues.map((i) => `${i.path}: ${i.message}`).join('\n')
    throw new Error(`Invalid calendar.config.json\n${detail}`)
  }
}
