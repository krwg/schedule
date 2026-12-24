import type { Lang } from '../config/types'
import { localeFor } from '../config/langs'
import { parseYmd, wallDate } from './time'

export function formatDayLabel(ymd: string, lang: Lang, timeZone: string, nowMs = Date.now()) {
  const locale = localeFor(lang)
  const { y, m, d } = parseYmd(ymd)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  const nowY = parseYmd(wallDate(nowMs, timeZone)).y
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: y === nowY ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatMonthTitle(year: number, month: number, lang: Lang) {
  const locale = localeFor(lang)
  const date = new Date(Date.UTC(year, month - 1, 1))
  const raw = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

export function formatDayHeading(ymd: string, lang: Lang) {
  const locale = localeFor(lang)
  const { y, m, d } = parseYmd(ymd)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function dowLabels(lang: Lang): string[] {
  const locale = localeFor(lang)

  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.UTC(2023, 0, 2 + i, 12))
    return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(date)
  })
}
