import { useCallback, useEffect, useMemo, useState } from 'react'
import { calendar } from '../config/load'
import { setStoragePrefix, storageKey } from '../config/storage'
import { AmbientSeason } from './components/AmbientSeason'
import { Avatar } from './components/Avatar'
import { DayView } from './components/DayView'
import { MonthView } from './components/MonthView'
import { Hint } from './components/Hint'
import { SettingsMenu } from './components/SettingsMenu'
import { SeasonMark } from './components/SeasonMark'
import { StatusCard } from './components/StatusCard'
import { Toolbar } from './components/Toolbar'
import { WeekView } from './components/WeekView'
import { useHourFormat } from './hooks/useHourFormat'
import { useSeason } from './hooks/useSeason'
import { useTheme } from './hooks/useTheme'
import { dowLabels, formatDayHeading, formatDayLabel, formatMonthTitle } from '../engine/format'
import { useIsMobileLayout } from './hooks/useMediaQuery'
import { formatHm, formatHmRange, shouldCompactHours } from '../engine/hours'
import { allowedLanguages, detectLang, fill, tLang, type I18nKey } from '../i18n/messages'
import { indexEvents, localizedText } from '../engine/events'
import { githubProfileUrl } from '../engine/github'
import { resolveHolidays } from '../engine/holidayPacks'
import { buildBusyIntervals, buildDuties, buildShifts, buildStatusIntervals, effectiveUntil, indexStarts, shiftsToIcs, todayInZone } from '../engine/schedule'
import { addDays, dowMon0, parseYmd, weekDates } from '../engine/time'
import { isEmbedMode, readUrlState, writeUrlState } from './urlState'
import type { CalendarConfig, Lang, ThemeMode, ViewMode } from '../config/types'

function isSameViewToday(view: ViewMode, selected: string, today: string, weekStartsOn: 0 | 1) {
  if (view === 'day') return selected === today
  if (view === 'week') {
    const sel = weekDates(selected, weekStartsOn)
    return sel.includes(today)
  }
  const s = parseYmd(selected)
  const t = parseYmd(today)
  return s.y === t.y && s.m === t.m
}

export function CalendarApp({
  config,
  preview = false,
}: {
  config: CalendarConfig
  preview?: boolean
}) {
  const cfg = config
  setStoragePrefix(preview ? `${cfg.site.storagePrefix}.preview` : cfg.site.storagePrefix)
  const languages = useMemo(() => allowedLanguages(cfg.settings.languages), [cfg.settings.languages])
  const themes = useMemo(
    () => (cfg.settings.themes?.length ? cfg.settings.themes : ['auto', 'light', 'dark']) as ThemeMode[],
    [cfg.settings.themes],
  )
  const marks = cfg.marks ?? []
  const events = cfg.events ?? []
  const profileLinks = cfg.profile.links ?? []

  const url0 = readUrlState()
  const embed = preview ? false : isEmbedMode()
  const { mode: themeMode, cycle: cycleTheme } = useTheme(themes)
  const { mode: seasonMode, season, cycle: cycleSeason } = useSeason(
    cfg.profile.timezone,
    cfg.features.seasons,
  )
  const { mode: hourMode, cycle: cycleHours } = useHourFormat()
  const [lang, setLang] = useState<Lang>(() => {
    const initial = url0.lang ?? detectLang(languages)
    return languages.includes(initial) ? initial : languages[0]!
  })
  const [view, setView] = useState<ViewMode>('month')
  const [selected, setSelected] = useState(() => url0.date ?? todayInZone(cfg))
  const [copied, setCopied] = useState(false)
  const [copiedIcs, setCopiedIcs] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [tick, setTick] = useState(0)

  const t = useCallback((key: I18nKey) => tLang(lang, key), [lang])

  useEffect(() => {
    if (!languages.includes(lang)) setLang(languages[0]!)
  }, [languages, lang])

  const holidays = useMemo(
    () =>
      cfg.features.holidays
        ? resolveHolidays(cfg.settings.holidayPack, cfg.holidays, cfg.pattern.from, cfg.pattern.until)
        : [],
    [cfg],
  )
  const shifts = useMemo(() => buildShifts(cfg), [cfg])
  const duties = useMemo(() => buildDuties(cfg), [cfg])
  const busy = useMemo(() => buildBusyIntervals(cfg), [cfg])
  const statusShifts = useMemo(() => buildStatusIntervals(cfg), [cfg])
  const starts = useMemo(() => indexStarts(shifts), [shifts])
  const dutyStarts = useMemo(() => indexStarts(duties), [duties])
  const eventsByDate = useMemo(() => indexEvents(events), [events])
  const absencesByDate = useMemo(() => {
    const map = new Map<string, NonNullable<CalendarConfig['absences']>[number]>()
    for (const item of cfg.absences ?? []) map.set(item.date, item)
    return map
  }, [cfg.absences])
  const github = cfg.profile.github?.trim() || ''
  const today = todayInZone(cfg)
  const cursor = parseYmd(selected)
  const until = useMemo(() => effectiveUntil(cfg), [cfg])
  const onTodayView = isSameViewToday(view, selected, today, cfg.settings.weekStartsOn)

  const formatDay = useCallback(
    (ymd: string) => formatDayLabel(ymd, lang, cfg.profile.timezone),
    [lang, cfg.profile.timezone],
  )
  const mobile = useIsMobileLayout()
  const formatTime = useCallback((hm: string) => formatHm(hm, hourMode, lang), [hourMode, lang])
  const hourCompact = shouldCompactHours(hourMode, lang, mobile)

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const rangeNote = useMemo(() => {
    if (selected < cfg.pattern.from) return t('beforeRange')
    if (selected >= until) return t('afterRange')
    return null
  }, [selected, t, until])

  const goToday = useCallback(() => {
    setSelected(todayInZone(cfg))
  }, [])

  const shift = useCallback(
    (delta: number) => {
      setSelected((prev) => {
        const cur = parseYmd(prev)
        if (view === 'month') {
          let { y, m } = cur
          m += delta
          if (m < 1) {
            m = 12
            y -= 1
          }
          if (m > 12) {
            m = 1
            y += 1
          }
          return `${y}-${String(m).padStart(2, '0')}-01`
        }
        if (view === 'week') return addDays(prev, delta * 7)
        return addDays(prev, delta)
      })
    },
    [view],
  )

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dataset.embed = embed ? '1' : '0'
    localStorage.setItem(storageKey('lang'), lang)
    if (!preview) {
      writeUrlState({ lang, date: selected, embed })
      document.title = cfg.site.title
    }
  }, [lang, selected, embed, preview, cfg.site.title])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 't' || e.key === 'T') goToday()
      if (e.key === 'ArrowLeft') shift(-1)
      if (e.key === 'ArrowRight') shift(1)
      if (e.key === '1') setView('month')
      if (e.key === '2') setView('week')
      if (e.key === '3') setView('day')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goToday, shift])

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  function viewTitle() {
    if (view === 'month') return formatMonthTitle(cursor.y, cursor.m, lang)
    if (view === 'week') {
      const days = weekDates(selected, cfg.settings.weekStartsOn)
      return `${t('weekOf')} ${formatDay(days[0])} – ${formatDay(days[6])}`
    }
    return formatDayHeading(selected, lang)
  }

  async function copyLink() {
    try {
      const href = preview ? window.location.href : writeUrlState({ lang, date: selected, embed })
      await navigator.clipboard.writeText(href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      
    }
  }

  function shiftsIcsUrl() {
    const base = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`
    return new URL(`${base}shifts.ics`, window.location.origin).href
  }

  async function copyIcsLink() {
    try {
      await navigator.clipboard.writeText(shiftsIcsUrl())
      setCopiedIcs(true)
      window.setTimeout(() => setCopiedIcs(false), 1600)
    } catch {
      
    }
  }

  function exportIcs() {
    const ics = shiftsToIcs(busy, {
      name: cfg.profile.name,
      tzid: cfg.profile.timezone,
      calName: cfg.site.title,
      prodId: cfg.site.prodId,
      uidHost: cfg.site.uidHost,
    })
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = cfg.site.icsFileName
    a.click()
    URL.revokeObjectURL(url)
  }

  const headline = localizedText(cfg.profile.headline, lang, t('headline'))

  const upcoming = useMemo(() => {
    const now = Date.now()
    return statusShifts.filter((s) => s.startMs > now).slice(0, 4)
  }, [statusShifts, tick])

  return (
    <div className={`app${menuOpen ? ' menu-open' : ''}${embed ? ' is-embed' : ''}${season ? ` is-season is-${season}` : ''}`}>
      {season && !embed ? <AmbientSeason season={season} /> : null}
      {!embed ? (
        <button
          type="button"
          className="menu-toggle pressable"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {t('menu')}
        </button>
      ) : null}

      <aside className="sidebar" id="sidebar">
        <div className="brand">
          <Avatar
            login={github || undefined}
            name={cfg.profile.name}
            size={42}
            avatarUrl={cfg.profile.avatarUrl}
          />
          <div className="brand-text">
            <p className="brand-kicker">{headline}</p>
            <h1 className="brand-name">{cfg.profile.name}</h1>
            {!embed && github ? (
              <a
                className="brand-handle"
                href={githubProfileUrl(github)}
                target="_blank"
                rel="noreferrer"
              >
                @{github}
              </a>
            ) : null}
            {!embed && profileLinks.length ? (
              <p className="brand-links">
                {profileLinks.map((link) => (
                  <a key={link.id} className="brand-handle" href={link.url} target="_blank" rel="noreferrer">
                    {link.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </div>

        <div className="status-sticky">
          <StatusCard
            shifts={statusShifts}
            formatDay={formatDay}
            formatTime={formatTime}
            season={season}
            labels={{
              now: t('now'),
              working: t('working'),
              onDuty: t('onDuty'),
              notWorking: t('notWorking'),
              notWorkingUntil: t('notWorkingUntil'),
              untilEndHint: t('untilEndHint'),
              untilNextHint: t('untilNextHint'),
              untilDutyEndHint: t('untilDutyEndHint'),
              untilNextDutyHint: t('untilNextDutyHint'),
              noShift: t('noShift'),
              statusHint: t('statusHint'),
            }}
          />
        </div>

        {!embed ? (
          <>
            <section className="side-block">
              <h2 className="side-title">{t('upcoming')}</h2>
              <ul className="upcoming-list upcoming-timeline">
                {upcoming.length ? (
                  upcoming.map((s, i) => (
                    <li key={`${s.kind}-${s.date}-${s.start}`} className={i === 0 ? 'is-next' : 'is-later'}>
                      <button
                        type="button"
                        className={`upcoming-node pressable${s.kind === 'duty' ? ' is-duty' : ''}${s.date === selected ? ' is-selected' : ''}${i === 0 ? ' is-next' : ''}`}
                        onClick={() => {
                          setSelected(s.date)
                          setView('day')
                          setMenuOpen(false)
                        }}
                      >
                        <span className="upcoming-track" aria-hidden>
                          <span className="upcoming-dot" />
                        </span>
                        <span className="upcoming-copy">
                          <span className="upcoming-dow">{dowLabels(lang)[dowMon0(s.date)]}</span>
                          <strong>{formatDay(s.date)}</strong>
                        </span>
                        <span className="upcoming-time">
                          {formatHmRange(s.start, s.end, hourMode, lang, { compact: hourCompact })}
                        </span>
                      </button>
                    </li>
                  ))
                ) : (
                  <li className="upcoming-empty">
                    <strong>{t('noShift')}</strong>
                  </li>
                )}
              </ul>
            </section>

            <section className="side-block side-secondary">
              <h2 className="side-title">
                {t('legend')}
                <Hint
                  text={fill(season === 'winter' ? t('tipWinter') : t('tip'), { start: cfg.pattern.start })}
                  label={t('tipLabel')}
                />
              </h2>
              <ul className="cal-list">
                <li>
                  {season ? (
                    <span className="dot snow">
                      <SeasonMark size={12} />
                    </span>
                  ) : (
                    <span className="dot work" />
                  )}
                  {t('work')}
                </li>
                <li>
                  {season ? (
                    <span className="dot snow-outline">
                      <SeasonMark size={12} variant="outline" />
                    </span>
                  ) : (
                    <span className="dot spill" />
                  )}
                  {t('spillMorning')}
                </li>
                {duties.length ? (
                  <>
                    <li>
                      {season ? (
                        <span className="dot snow">
                          <SeasonMark size={12} color="var(--duty)" />
                        </span>
                      ) : (
                        <span className="dot duty" />
                      )}
                      {t('duty')}
                    </li>
                    <li>
                      <span className="dot duty-spill" />
                      {t('dutySpill')}
                    </li>
                  </>
                ) : null}
                {marks.map((mark) => (
                  <li key={mark.id}>
                    {season ? (
                      <span className="dot snow">
                        <SeasonMark size={12} color={mark.color} />
                      </span>
                    ) : (
                      <span className="dot" style={{ background: mark.color }} />
                    )}
                    {localizedText(mark.label, lang, mark.id)}
                  </li>
                ))}
                {(cfg.absences ?? []).some((item) => item.kind === 'sick') ? (
                  <li>
                    {season ? (
                      <span className="dot snow">
                        <SeasonMark size={12} color="var(--danger)" />
                      </span>
                    ) : (
                      <span className="dot" style={{ background: 'var(--danger)' }} />
                    )}
                    {t('sick')}
                  </li>
                ) : null}
                {(cfg.absences ?? []).some((item) => item.kind === 'vacation') ? (
                  <li>
                    {season ? (
                      <span className="dot snow">
                        <SeasonMark size={12} color="var(--vacation)" />
                      </span>
                    ) : (
                      <span className="dot" style={{ background: 'var(--vacation)' }} />
                    )}
                    {t('vacation')}
                  </li>
                ) : null}
                <li>
                  <span className="dot off" />
                  {t('off')}
                </li>
              </ul>
            </section>

            <div className="sidebar-foot">
              <SettingsMenu
                lang={lang}
                languages={languages}
                themeMode={themeMode}
                seasonMode={seasonMode}
                hourMode={hourMode}
                copied={copied}
                copiedIcs={copiedIcs}
                showSeason={cfg.features.seasons}
                showIcs={cfg.features.ics}
                labels={{
                  settings: t('settings'),
                  language: t('language'),
                  theme: t('theme'),
                  themeAuto: t('themeAuto'),
                  themeLight: t('themeLight'),
                  themeDark: t('themeDark'),
                  season: t('season'),
                  seasonAuto: t('seasonAuto'),
                  seasonWinter: t('seasonWinter'),
                  seasonOff: t('seasonOff'),
                  hours: t('hours'),
                  hoursAuto: t('hoursAuto'),
                  hours12: t('hours12'),
                  hours24: t('hours24'),
                  copyLink: t('copyLink'),
                  copied: t('copied'),
                  copyIcs: t('copyIcs'),
                  copiedIcs: t('copiedIcs'),
                  exportIcs: t('exportIcs'),
                  createdWith: t('createdWith'),
                }}
                onLang={setLang}
                onTheme={cycleTheme}
                onSeason={cycleSeason}
                onHours={cycleHours}
                onCopy={copyLink}
                onCopyIcs={copyIcsLink}
                onExportIcs={exportIcs}
              />
              <p className="tz-note">
                {cfg.profile.timezoneLabel}
                {!online ? (
                  <>
                    <br />
                    {t('offline')}
                  </>
                ) : null}
              </p>
            </div>
          </>
        ) : null}
      </aside>

      {menuOpen ? (
        <button type="button" className="scrim" aria-label="Close" onClick={() => setMenuOpen(false)} />
      ) : null}

      {!embed ? (
        <main className="main">
          <Toolbar
            title={viewTitle()}
            view={view}
            showToday={!onTodayView}
            onView={setView}
            onToday={goToday}
            onPrev={() => shift(-1)}
            onNext={() => shift(1)}
            labels={{
              month: t('month'),
              week: t('week'),
              day: t('day'),
              today: t('today'),
            }}
          />

          {rangeNote ? <p className="range-banner">{rangeNote}</p> : null}

          <div className="view-root" key={`${view}-${selected.slice(0, 7)}`}>
            {view === 'month' ? (
            <MonthView
              year={cursor.y}
              month={cursor.m}
              weekStartsOn={cfg.settings.weekStartsOn}
              lang={lang}
              today={today}
              selected={selected}
              starts={starts}
              dutyStarts={dutyStarts}
              season={season}
              hourMode={hourMode}
              holidays={holidays}
              marks={marks}
              eventsByDate={eventsByDate}
              absencesByDate={absencesByDate}
              onSelect={(ymd) => {
                setSelected(ymd)
                setView('day')
              }}
            />
          ) : null}
          {view === 'week' ? (
              <WeekView
                anchor={selected}
                weekStartsOn={cfg.settings.weekStartsOn}
                lang={lang}
                today={today}
                selected={selected}
                starts={starts}
                dutyStarts={dutyStarts}
                hourMode={hourMode}
                holidays={holidays}
                marks={marks}
                eventsByDate={eventsByDate}
                absencesByDate={absencesByDate}
                season={season}
                offLabel={t('off')}
                todayLabel={t('today')}
                onSelect={(ymd) => {
                  setSelected(ymd)
                  setView('day')
                }}
              />
            ) : null}
            {view === 'day' ? (
              <DayView
                ymd={selected}
                lang={lang}
                cfg={cfg}
                starts={starts}
                dutyStarts={dutyStarts}
                hourMode={hourMode}
                holidays={holidays}
                marks={marks}
                events={eventsByDate.get(selected) ?? []}
                absence={absencesByDate.get(selected)}
                season={season}
                labels={{
                  off: t('off'),
                  continuesFrom: t('continuesFrom'),
                  schedule: t('schedule'),
                  onLine: t('onLine'),
                  onDuty: t('onDuty'),
                  sick: t('sick'),
                  vacation: t('vacation'),
                }}
              />
            ) : null}
          </div>

          {!onTodayView ? (
            <button
              type="button"
              className="today-fab pressable"
              onClick={goToday}
              aria-label={t('backToday')}
              title={t('backToday')}
            >
              <span className="today-fab-icon" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <rect x="2.5" y="3.5" width="13" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M2.5 7h13" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M6 2.5v2M12 2.5v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="9" cy="11.5" r="1.4" fill="currentColor" />
                </svg>
              </span>
              <span className="today-fab-label">{t('today')}</span>
            </button>
          ) : null}
        </main>
      ) : null}
    </div>
  )
}

export default function App({ config = calendar }: { config?: CalendarConfig }) {
  return <CalendarApp config={config} />
}
