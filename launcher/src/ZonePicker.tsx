import { useMemo, useState } from 'react'
import { gmtOffset, sortedZones, timezoneLabel } from './factory'
import { t, type UiLang } from './i18n'

export function ZonePicker({
  value,
  onChange,
  lang = 'ru',
}: {
  value: string
  onChange: (tz: string) => void
  lang?: UiLang
}) {
  const [query, setQuery] = useState('')
  const zones = useMemo(() => sortedZones(), [])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return zones
    return zones.filter((tz) => timezoneLabel(tz).toLowerCase().includes(q) || tz.toLowerCase().includes(q))
  }, [query, zones])

  return (
    <div className="zone-picker">
      <p className="zone-current">{timezoneLabel(value)}</p>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t(lang, 'zoneSearch')}
      />
      <div className="zone-list" role="listbox" aria-label={t(lang, 'timezone')}>
        {filtered.map((tz) => (
          <button
            key={tz}
            type="button"
            role="option"
            aria-selected={tz === value}
            className={tz === value ? 'active' : ''}
            onClick={() => onChange(tz)}
          >
            <strong>{gmtOffset(tz)}</strong>
            <span>{tz}</span>
          </button>
        ))}
        {!filtered.length ? <p className="muted">{t(lang, 'nothingFound')}</p> : null}
      </div>
    </div>
  )
}
