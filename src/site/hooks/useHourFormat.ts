import { useEffect, useState } from 'react'
import type { HourMode } from '../../config/types'
import { storageKey } from '../../config/storage'

function detect(): HourMode {
  const saved = localStorage.getItem(storageKey('hours'))
  if (saved === 'auto' || saved === 'h12' || saved === 'h24') return saved
  return 'auto'
}

export function useHourFormat() {
  const [mode, setMode] = useState<HourMode>(detect)

  useEffect(() => {
    localStorage.setItem(storageKey('hours'), mode)
  }, [mode])

  function cycle() {
    setMode((m) => (m === 'auto' ? 'h12' : m === 'h12' ? 'h24' : 'auto'))
  }

  return { mode, setMode, cycle }
}
