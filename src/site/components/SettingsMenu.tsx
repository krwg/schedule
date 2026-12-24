import { useEffect, useRef, useState } from 'react'
import type { HourMode, Lang, SeasonMode, ThemeMode } from '../../config/types'
import { LANG_LABELS } from '../../config/langs'

function GearIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M19.4 13.1a7.7 7.7 0 0 0 .05-2.2l2.05-1.6-1.9-3.3-2.45.7a7.9 7.9 0 0 0-1.9-1.1L14.8 2h-5.6l-.45 2.6a7.9 7.9 0 0 0-1.9 1.1l-2.45-.7-1.9 3.3 2.05 1.6a7.7 7.7 0 0 0 0 2.2L2.5 14.7l1.9 3.3 2.45-.7c.58.45 1.22.82 1.9 1.1L9.2 22h5.6l.45-2.6c.68-.28 1.32-.65 1.9-1.1l2.45.7 1.9-3.3-2.1-1.6Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SettingsMenu({
  lang,
  languages = ['ru', 'en'],
  themeMode,
  seasonMode,
  hourMode,
  copied,
  copiedIcs,
  showSeason = true,
  showIcs = true,
  labels,
  onLang,
  onTheme,
  onSeason,
  onHours,
  onCopy,
  onCopyIcs,
  onExportIcs,
}: {
  lang: Lang
  languages?: Lang[]
  themeMode: ThemeMode
  seasonMode: SeasonMode
  hourMode: HourMode
  copied: boolean
  copiedIcs: boolean
  showSeason?: boolean
  showIcs?: boolean
  labels: {
    settings: string
    language: string
    theme: string
    themeAuto: string
    themeLight: string
    themeDark: string
    season: string
    seasonAuto: string
    seasonWinter: string
    seasonOff: string
    hours: string
    hoursAuto: string
    hours12: string
    hours24: string
    copyLink: string
    copied: string
    copyIcs: string
    copiedIcs: string
    exportIcs: string
    createdWith: string
  }
  onLang: (lang: Lang) => void
  onTheme: () => void
  onSeason: () => void
  onHours: () => void
  onCopy: () => void
  onCopyIcs: () => void
  onExportIcs: () => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const themeLabel =
    themeMode === 'auto' ? labels.themeAuto : themeMode === 'light' ? labels.themeLight : labels.themeDark
  const seasonLabel =
    seasonMode === 'auto' ? labels.seasonAuto : seasonMode === 'winter' ? labels.seasonWinter : labels.seasonOff
  const hoursLabel =
    hourMode === 'auto' ? labels.hoursAuto : hourMode === 'h12' ? labels.hours12 : labels.hours24

  return (
    <div className={`settings-menu${open ? ' is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="settings-trigger pressable"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={labels.settings}
        title={labels.settings}
        onClick={() => setOpen((v) => !v)}
      >
        <GearIcon />
      </button>
      {open ? (
        <div className="settings-panel" role="menu">
          <button
            type="button"
            role="menuitem"
            className="pressable"
            onClick={() => {
              const pool = languages.length ? languages : (['ru', 'en'] as Lang[])
              const i = pool.indexOf(lang)
              onLang(pool[(i + 1) % pool.length]!)
            }}
          >
            <span>{labels.language}</span>
            <strong>{LANG_LABELS[lang] ?? lang.toUpperCase()}</strong>
          </button>
          <button
            type="button"
            role="menuitem"
            className="pressable"
            onClick={() => {
              onTheme()
            }}
          >
            <span>{labels.theme}</span>
            <strong>{themeLabel}</strong>
          </button>
          {showSeason ? (
            <button
              type="button"
              role="menuitem"
              className="pressable"
              onClick={() => {
                onSeason()
              }}
            >
              <span>{labels.season}</span>
              <strong>{seasonLabel}</strong>
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className="pressable"
            onClick={() => {
              onHours()
            }}
          >
            <span>{labels.hours}</span>
            <strong>{hoursLabel}</strong>
          </button>
          <button
            type="button"
            role="menuitem"
            className="pressable"
            onClick={() => {
              onCopy()
            }}
          >
            <span>{copied ? labels.copied : labels.copyLink}</span>
          </button>
          {showIcs ? (
            <>
              <button
                type="button"
                role="menuitem"
                className="pressable"
                onClick={() => {
                  onCopyIcs()
                }}
              >
                <span>{copiedIcs ? labels.copiedIcs : labels.copyIcs}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="pressable"
                onClick={() => {
                  onExportIcs()
                  setOpen(false)
                }}
              >
                <span>{labels.exportIcs}</span>
              </button>
            </>
          ) : null}
          <p className="settings-credit">
            {labels.createdWith}{' '}
            <a href="https://github.com/krwg/schedule" target="_blank" rel="noreferrer">
              schedule
            </a>
            <span>https://github.com/krwg/schedule</span>
          </p>
        </div>
      ) : null}
    </div>
  )
}
