import type { HourMode, Lang } from '../config/types'
import { localeFor, prefersHour12 } from '../config/langs'

export function resolveHourCycle(mode: HourMode, lang: Lang): 'h12' | 'h23' {
  if (mode === 'h12') return 'h12'
  if (mode === 'h24') return 'h23'
  return prefersHour12(lang) ? 'h12' : 'h23'
}

type FmtOpts = { compact?: boolean }


export function formatHm(hm: string, mode: HourMode, lang: Lang, opts: FmtOpts = {}) {
  const compact = Boolean(opts.compact)
  if (hm === '24:00') {
    if (resolveHourCycle(mode, lang) === 'h12') return compact ? '12a' : '12:00 AM'
    return '24:00'
  }
  const [hs, ms] = hm.split(':').map(Number)
  const cycle = resolveHourCycle(mode, lang)
  if (cycle === 'h23') {
    return `${String(hs).padStart(2, '0')}:${String(ms).padStart(2, '0')}`
  }

  if (compact) {
    const h12 = hs % 12 || 12
    const ap = hs < 12 ? 'a' : 'p'
    return ms === 0 ? `${h12}${ap}` : `${h12}:${String(ms).padStart(2, '0')}${ap}`
  }

  const date = new Date(Date.UTC(2020, 0, 1, hs, ms))
  return new Intl.DateTimeFormat(localeFor(lang), {
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
    timeZone: 'UTC',
  }).format(date)
}

export function formatHmRange(from: string, to: string, mode: HourMode, lang: Lang, opts: FmtOpts = {}) {
  const end =
    to === '24:00'
      ? `${formatHm('00:00', mode, lang, opts)}+`
      : formatHm(to, mode, lang, opts)
  return `${formatHm(from, mode, lang, opts)}–${end}`
}

export function formatHourTick(hour: number, mode: HourMode, lang: Lang, opts: FmtOpts = {}) {
  const cycle = resolveHourCycle(mode, lang)
  if (cycle === 'h23') return String(hour).padStart(2, '0')
  if (opts.compact) {
    const h12 = hour % 12 || 12
    return `${h12}${hour < 12 ? 'a' : 'p'}`
  }
  const date = new Date(Date.UTC(2020, 0, 1, hour, 0))
  return new Intl.DateTimeFormat(localeFor(lang), {
    hour: 'numeric',
    hourCycle: 'h12',
    timeZone: 'UTC',
  }).format(date)
}


export function shouldCompactHours(mode: HourMode, lang: Lang, isMobile: boolean) {
  return isMobile && resolveHourCycle(mode, lang) === 'h12'
}
