import { useEffect, useState } from 'react'
import type { ThemeMode } from '../../config/types'
import { storageKey } from '../../config/storage'

function detect(): ThemeMode {
  const saved = localStorage.getItem(storageKey('theme'))
  if (saved === 'auto' || saved === 'light' || saved === 'dark') return saved
  return 'auto'
}

const ALL_THEMES: ThemeMode[] = ['auto', 'light', 'dark']

export function useTheme(allowed: readonly ThemeMode[] = ALL_THEMES) {
  const pool = allowed.length ? allowed : ALL_THEMES
  const [mode, setMode] = useState<ThemeMode>(() => {
    const saved = detect()
    return pool.includes(saved) ? saved : pool[0]!
  })

  useEffect(() => {
    const dark =
      mode === 'dark' ||
      (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem(storageKey('theme'), mode)

    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if (mode === 'auto') {
        document.documentElement.dataset.theme = mq.matches ? 'dark' : 'light'
      }
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [mode])

  function cycle() {
    setMode((m) => {
      const i = pool.indexOf(m)
      return pool[(i + 1) % pool.length]!
    })
  }

  return { mode, setMode, cycle }
}
