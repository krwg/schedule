import type { ActiveSeason, SeasonMode } from '../config/types'

export type { ActiveSeason, SeasonMode }

const MODES: SeasonMode[] = ['auto', 'winter', 'off']


export function isWinterMonth(month: number) {
  return month === 11 || month === 12 || month === 1 || month === 2
}

export function monthInZone(nowMs: number, timeZone: string) {
  return Number(
    new Intl.DateTimeFormat('en-CA', { timeZone, month: 'numeric' }).format(new Date(nowMs)),
  )
}

export function resolveSeason(mode: SeasonMode, nowMs: number, timeZone: string): ActiveSeason | null {
  if (mode === 'off') return null
  if (mode === 'winter') return 'winter'
  return isWinterMonth(monthInZone(nowMs, timeZone)) ? 'winter' : null
}

export function isSeasonMode(value: string | null): value is SeasonMode {
  return value === 'auto' || value === 'winter' || value === 'off'
}

export function nextSeasonMode(mode: SeasonMode): SeasonMode {
  const i = MODES.indexOf(mode)
  return MODES[(i + 1) % MODES.length]!
}
