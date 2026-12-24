import { useEffect, useState } from 'react'
import { storageKey } from '../../config/storage'
import {
  isSeasonMode,
  isWinterMonth,
  monthInZone,
  nextSeasonMode,
  resolveSeason,
  type SeasonMode,
} from '../../engine/season'

export type { ActiveSeason, SeasonMode } from '../../engine/season'

export function isWinterNow(nowMs: number, timeZone: string) {
  return isWinterMonth(monthInZone(nowMs, timeZone))
}

function detect(): SeasonMode {
  const saved = localStorage.getItem(storageKey('season'))
  if (isSeasonMode(saved)) return saved
  return 'auto'
}

export function useSeason(timeZone: string, enabled = true) {
  const [mode, setMode] = useState<SeasonMode>(detect)
  const season = enabled ? resolveSeason(mode, Date.now(), timeZone) : null

  useEffect(() => {
    document.documentElement.dataset.season = season ?? 'none'
    if (enabled) localStorage.setItem(storageKey('season'), mode)
  }, [enabled, mode, season])

  function cycle() {
    setMode((m) => nextSeasonMode(m))
  }

  return { mode, season, setMode, cycle }
}
