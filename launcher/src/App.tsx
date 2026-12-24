import { useEffect, useMemo, useState } from 'react'
import { listen } from '@tauri-apps/api/event'
import type { AbsenceEntry, AbsenceKind, CalendarConfig, DutyEntry, EventEntry, HolidayPack, Lang, ThemeMode } from '@calendar/config/types'
import { PATTERN_TEMPLATES, patternKind } from '@calendar/engine/patterns'
import { validateCalendar } from '@calendar/config/validate'
import { api, isTauri, type GithubProfile, type LauncherSettings, type PublishResult, type ScheduleMeta, type UpdateInfo } from './api'
import { pagesFromRepoUrl } from '@calendar/config/pages'
import { siteFiles } from './sitePublish'
import {
  addAbsence,
  addDuty,
  addEvent,
  applyHiddenPages,
  applySiteTitle,
  applyTemplateId,
  cloneConfig,
  configFromDraft,
  draftFromBlank,
  publishReadme,
  timezoneLabel,
  type WizardDraft,
} from './factory'
import { HolidayChoices, LanguageChoices, ThemeChoices } from './Choices'
import { DateField, formatVersion, isDate, isTime, TimeField } from './fields'
import { STEP_KEYS, WEEKDAY_KEYS, t, uiLang, type UiKey, type UiLang } from './i18n'
import { Markdown } from './Markdown'
import { Preview } from './Preview'
import { ZonePicker } from './ZonePicker'
import logo from './assets/logo.png'
import localNotes from '../../CHANGELOG.md?raw'

type Tab = 'schedules' | 'settings'
type Mode = 'home' | 'wizard' | 'edit'
type SettingsSection = 'appearance' | 'updates' | 'about'

const STEPS = STEP_KEYS
const WEEKDAYS = WEEKDAY_KEYS

function applyTheme(theme: string) {
  const dark = theme === 'dark' || (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

export default function App() {
  const [tab, setTab] = useState<Tab>('schedules')
  const [mode, setMode] = useState<Mode>('home')
  const [schedules, setSchedules] = useState<ScheduleMeta[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [cfg, setCfg] = useState<CalendarConfig | null>(null)
  const [folder, setFolder] = useState('')
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<WizardDraft>(draftFromBlank)
  const [settings, setSettings] = useState<LauncherSettings>({ theme: 'auto', language: 'ru', auto_update: true })
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [status, setStatus] = useState('')
  const [dutyDate, setDutyDate] = useState('')
  const [dutyStart, setDutyStart] = useState('09:00')
  const [dutyEnd, setDutyEnd] = useState('18:00')
  const [eventDate, setEventDate] = useState('')
  const [eventMark, setEventMark] = useState('event')
  const [eventTitle, setEventTitle] = useState('')
  const [eventColor, setEventColor] = useState('#c45c26')
  const [absenceDate, setAbsenceDate] = useState('')
  const [absenceKind, setAbsenceKind] = useState<AbsenceKind>('sick')
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('appearance')
  const [appVersion, setAppVersion] = useState('1.3.1')
  const [repoInput, setRepoInput] = useState('')
  const [githubToken, setGithubToken] = useState('')
  const [profile, setProfile] = useState<GithubProfile | null>(null)
  const [loginOpen, setLoginOpen] = useState(false)
  const [loginCode, setLoginCode] = useState<string | null>(null)
  const [loginManual, setLoginManual] = useState(false)
  const [loginAccounts, setLoginAccounts] = useState<string[]>([])
  const [loginError, setLoginError] = useState('')
  const [publishBusy, setPublishBusy] = useState(false)
  const [publishLog, setPublishLog] = useState<string[]>([])
  const [publishedOnce, setPublishedOnce] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishResult | null>(null)

  const issues = useMemo(() => (cfg ? validateCalendar(cfg) : []), [cfg])
  const lang = uiLang(settings.language)
  const L = (key: UiKey) => t(lang, key)

  async function refresh(keepEdit = false) {
    await api.ensureDataDir()
    const [list, stored, version] = await Promise.all([api.listSchedules(), api.readSettings(), api.appVersion()])
    setSchedules(list)
    setSettings(stored)
    setAppVersion(version)
    applyTheme(stored.theme)
    try {
      const info = await api.checkUpdates()
      setUpdate(info)
      if (stored.auto_update && info.newer) {
        setStatus(await api.installUpdate())
      }
    } catch {
      setUpdate(null)
    }
    if (keepEdit && activeId && list.some((item) => item.id === activeId)) {
      await openSchedule(activeId, list)
      return
    }
    setMode('home')
    setCfg(null)
    setActiveId(null)
  }

  async function openSchedule(id: string, list = schedules) {
    const meta = list.find((s) => s.id === id)
    const raw = await api.readSchedule(id)
    setActiveId(id)
    setFolder(meta?.folder ?? '')
    const next = JSON.parse(raw) as CalendarConfig
    next.profile.timezoneLabel = timezoneLabel(next.profile.timezone)
    setCfg(next)
    setEventColor(next.marks?.[0]?.color ?? '#c45c26')
    setEventMark(next.marks?.[0]?.id ?? 'event')
    setRepoInput(next.site.repoUrl ?? profile?.repo_url ?? next.profile.github ?? '')
    setPublishResult(null)
    setPublishLog([])
    setPublishedOnce(false)
    setMode('edit')
    setStatus('')
  }

  useEffect(() => {
    void refresh()
    void loadProfile()
  }, [])

  async function loadProfile() {
    try {
      const next = await api.githubProfile()
      setProfile(next)
      if (next.repo_url) setRepoInput((current) => current || next.repo_url || '')
      return next
    } catch {
      setProfile(null)
      return null
    }
  }

  useEffect(() => {
    if (!isTauri()) return
    let stop: (() => void) | undefined
    void listen<string>('publish-log', (event) => {
      setPublishLog((lines) => [...lines, event.payload])
    }).then((unlisten) => {
      stop = unlisten
    })
    return () => stop?.()
  }, [])

  async function saveCurrent(next = cfg, nextFolder = folder, id = activeId) {
    if (!next || !id) return
    const name = next.profile.name || 'Schedule'
    const json = `${JSON.stringify(next, null, 2)}\n`
    await api.writeSchedule(id, name, nextFolder, json)
    try {
      if (nextFolder && !profile?.schedule_ready) await api.writePublish(nextFolder, json, publishReadme(next))
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
      return
    }
    setCfg(next)
    setSchedules(await api.listSchedules())
    setStatus(t(uiLang(settings.language), 'saved'))
  }

  async function finishWizard() {
    if (!draft.folder) {
      setStatus(t(uiLang(settings.language), 'fieldFolder'))
      return
    }
    if (!draft.name.trim()) {
      setStatus(t(uiLang(settings.language), 'fieldName'))
      return
    }
    if (!draft.github.trim() && !draft.photoPath) {
      setStatus(t(uiLang(settings.language), 'photoRequired'))
      return
    }
    const next = configFromDraft(draft)
    if (draft.photoPath && draft.folder) {
      try {
        await api.copyInto(draft.photoPath, draft.folder, 'avatar.jpg')
        next.profile.avatarUrl = 'avatar.jpg'
      } catch {
        next.profile.avatarUrl = draft.photoPath
      }
    }
    const id = `s${Date.now()}`
    try {
      await api.writePublish(draft.folder, `${JSON.stringify(next, null, 2)}\n`, publishReadme(next))
      await api.writeSchedule(id, next.profile.name, draft.folder, `${JSON.stringify(next, null, 2)}\n`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
      return
    }
    setSchedules(await api.listSchedules())
    setActiveId(id)
    setFolder(draft.folder)
    setCfg(next)
    setRepoInput(next.site.repoUrl ?? '')
    setPublishResult(null)
    setPublishLog([])
    setPublishedOnce(false)
    setMode('edit')
    setStatus(t(uiLang(settings.language), 'created'))
  }

  function patch(fn: (draftCfg: CalendarConfig) => void) {
    if (!cfg) return
    const next = cloneConfig(cfg)
    fn(next)
    setCfg(next)
  }

  async function publishCurrent() {
    if (!cfg || !folder) {
      setStatus(L('pickFolderFirst'))
      return
    }
    if (!profile?.login) {
      setStatus(L('githubNeedLogin'))
      void startGithubLogin()
      return
    }
    const pages = pagesFromRepoUrl(repoInput || profile.repo_url || '')
    if (!pages) {
      setStatus(L('needRepo'))
      return
    }
    setPublishBusy(true)
    setPublishLog([])
    setStatus(L('preparing'))
    try {
      const next = cloneConfig(cfg)
      const configOnly = Boolean(profile?.schedule_ready)
      const storagePrefix = next.site.storagePrefix
      const uidHost = next.site.uidHost
      applyHiddenPages(next, pages.repoUrl, next.profile.name)
      next.site.repoUrl = pages.repoUrl
      next.site.siteUrl = pages.siteUrl
      next.site.basePath = pages.basePath
      if (configOnly) {
        next.site.storagePrefix = storagePrefix
        next.site.uidHost = uidHost
      }
      if (githubToken.trim()) await api.saveGithubToken(githubToken.trim())
      const json = `${JSON.stringify(next, null, 2)}\n`
      await api.writeSchedule(activeId!, next.profile.name || 'Schedule', folder, json)
      if (configOnly) {
        setPublishLog(['Обновляю только конфиг. Остальные файлы сайта не трогаю.'])
      } else {
        await api.writePublish(folder, json, publishReadme(next))
        await api.prepareSite(folder, siteFiles(next))
      }
      const result = await api.publishGithub(
        folder,
        pages.owner,
        pages.repo,
        githubToken.trim() || undefined,
        configOnly,
        json,
      )
      setCfg(next)
      setPublishResult(result)
      setPublishedOnce(true)
      setStatus(result.note)
      setPublishLog((lines) => [...lines, result.note])
      void loadProfile()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setStatus(message)
      setPublishLog((lines) => [...lines, message])
    } finally {
      setPublishBusy(false)
    }
  }

  async function startGithubLogin(forceBrowser = false) {
    setLoginOpen(true)
    setLoginCode(null)
    setLoginManual(false)
    setLoginError('')
    try {
      const accounts = forceBrowser ? [] : await api.githubAccounts()
      setLoginAccounts(accounts)
      if (accounts.length) return
      const started = await api.githubLoginStart()
      if (started.state === 'manual') {
        setLoginManual(true)
        return
      }
      setLoginCode(started.code)
      let openedDevice = false
      if (started.code) {
        openedDevice = true
        void api.openUrl('https://github.com/login/device')
      }
      for (let i = 0; i < 90; i += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 2000))
        const status = await api.githubLoginStatus()
        if (status.code) {
          setLoginCode(status.code)
          if (!openedDevice) {
            openedDevice = true
            void api.openUrl('https://github.com/login/device')
          }
        }
        if (status.state === 'ready') {
          const next = await loadProfile()
          setLoginOpen(false)
          setStatus(next?.login ? `${L('githubSignedIn')}: ${next.login}` : L('githubSignedIn'))
          return
        }
        if (status.state === 'error') {
          const message = status.error || L('githubLoginTitle')
          setLoginError(message)
          setStatus(message)
          return
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setLoginError(message)
      setStatus(message)
    }
  }

  async function useSavedGithubAccount(login: string) {
    setLoginError('')
    try {
      const status = await api.githubUseAccount(login)
      if (status.state !== 'ready') {
        const message = status.error || L('githubLoginTitle')
        setLoginError(message)
        setStatus(message)
        return
      }
      const next = await loadProfile()
      setLoginOpen(false)
      setStatus(next?.login ? `${L('githubSignedIn')}: ${next.login}` : L('githubSignedIn'))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      setLoginError(message)
      setStatus(message)
    }
  }

  async function signOutGithub() {
    await api.githubLogout()
    setProfile(null)
    setStatus('')
  }

  async function saveSettings(next: LauncherSettings) {
    setSettings(next)
    applyTheme(next.theme)
    await api.writeSettings(next)
  }

  async function downloadExisting() {
    if (!profile?.login || !profile.schedule_ready) {
      setStatus(L('githubNeedLogin'))
      return
    }
    const picked = await api.pickFolder()
    if (!picked) return
    setStatus(L('downloadingCalendar'))
    try {
      const json = await api.cloneSchedule(picked, profile.login, 'schedule')
      const next = JSON.parse(json) as CalendarConfig
      next.profile.timezoneLabel = timezoneLabel(next.profile.timezone)
      const id = `s${Date.now()}`
      await api.writeSchedule(id, next.profile.name || 'Schedule', picked, json)
      setSchedules(await api.listSchedules())
      setActiveId(id)
      setFolder(picked)
      setCfg(next)
      setRepoInput(next.site.repoUrl ?? profile.repo_url ?? '')
      setPublishResult(null)
      setPublishLog([])
      setPublishedOnce(true)
      setMode('edit')
      setStatus(L('downloadedCalendar'))
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    }
  }

  function startWizard() {
    if (profile?.schedule_ready) {
      void downloadExisting()
      return
    }
    setDraft(draftFromBlank())
    setStep(0)
    setStatus('')
    setMode('wizard')
  }

  const notes = update?.newer && update.notes.trim() ? update.notes : localNotes

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <img src={logo} alt="" width={28} height={28} />
          <span>schedule</span>
          <span className="ver">{formatVersion(appVersion)}</span>
        </div>
        <div className="tabs">
          <button
            className={tab === 'schedules' ? 'active' : ''}
            onClick={() => {
              setTab('schedules')
              if (mode !== 'wizard') setMode('home')
            }}
          >
            {L('mySchedules')}
          </button>
          <button
            className={tab === 'settings' ? 'active' : ''}
            onClick={() => {
              setTab('settings')
              setStatus('')
            }}
          >
            {L('launcherSettings')}
          </button>
        </div>
        <div className="profile-chip">
          {profile?.login ? (
            <>
              {profile.avatar_url ? <img src={profile.avatar_url} alt="" width={28} height={28} /> : null}
              <button className="linkish" onClick={() => void api.openUrl(`https://github.com/${profile.login}`)}>
                {profile.name || profile.login}
              </button>
              <button className="btn ghost" onClick={() => void signOutGithub()}>
                {L('githubSignOut')}
              </button>
            </>
          ) : (
            <button className="btn" onClick={() => void startGithubLogin()}>
              {L('githubSignIn')}
            </button>
          )}
        </div>
      </header>

      <main className={`main${mode === 'edit' && tab === 'schedules' ? ' is-edit' : ''}`}>
        {tab === 'settings' ? (
          <SettingsPanel
            section={settingsSection}
            onSection={setSettingsSection}
            settings={settings}
            update={update}
            notes={notes}
            version={appVersion}
            status={status}
            onTheme={(theme) => void saveSettings({ ...settings, theme })}
            onAuto={(auto_update) => void saveSettings({ ...settings, auto_update })}
            onOpenRepo={() => void api.openUrl('https://github.com/krwg/schedule')}
            lang={lang}
            onLanguage={(language) => void saveSettings({ ...settings, language })}
          />
        ) : mode === 'wizard' ? (
          <Wizard
            step={step}
            draft={draft}
            status={status}
            onDraft={setDraft}
            onStep={setStep}
            onCancel={() => setMode('home')}
            onFinish={() => void finishWizard()}
            lang={lang}
          />
        ) : mode === 'edit' && cfg && activeId ? (
          <div className="split">
            <div className="panel edit-panel">
              {update?.newer ? <div className="banner">{L('newerAvailable')} {formatVersion(update.latest)}. {L('updateBanner')}</div> : null}
              <div className="edit-head">
                <button className="btn ghost" onClick={() => void refresh()}>
                  {L('backToList')}
                </button>
                <button className="btn ghost" onClick={startWizard}>
                  {L('newSchedule')}
                </button>
              </div>
              <div className="quick">
                <div>
                  <h3>{L('addDuties')}</h3>
                  <DateField lang={lang} value={dutyDate} onChange={setDutyDate} invalid={Boolean(dutyDate) && !isDate(dutyDate)} />
                  <div className="time-row">
                    <TimeField value={dutyStart} onChange={setDutyStart} invalid={!isTime(dutyStart)} />
                    <TimeField value={dutyEnd} onChange={setDutyEnd} invalid={!isTime(dutyEnd)} />
                  </div>
                  <button
                    className="btn ghost"
                    disabled={!isDate(dutyDate) || !isTime(dutyStart) || !isTime(dutyEnd)}
                    onClick={() =>
                      patch((d) => {
                        d.duties = addDuty(d.duties, dutyDate, dutyStart, dutyEnd)
                      })
                    }
                  >
                    {L('addDuties')}
                  </button>
                  <ul>
                    {(cfg.duties ?? []).map((duty: DutyEntry) => (
                      <li key={duty.date}>
                        {duty.date} {duty.start}–{duty.end}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3>{L('addEvent')}</h3>
                  <DateField lang={lang} value={eventDate} onChange={setEventDate} invalid={Boolean(eventDate) && !isDate(eventDate)} />
                  <select
                    value={eventMark}
                    onChange={(e) => {
                      const mark = e.target.value
                      setEventMark(mark)
                      const found = (cfg.marks ?? []).find((item) => item.id === mark)
                      if (found) setEventColor(found.color)
                    }}
                  >
                    {(cfg.marks ?? []).map((mark) => (
                      <option key={mark.id} value={mark.id}>
                        {typeof mark.label === 'string' ? mark.label : mark.label[lang] || mark.label.ru || mark.id}
                      </option>
                    ))}
                  </select>
                  <input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder={L('title')} />
                  <label className="field">
                    {L('markColor')}
                    <input
                      type="color"
                      value={eventColor}
                      onChange={(e) => setEventColor(e.target.value)}
                    />
                  </label>
                  <button
                    className="btn ghost"
                    disabled={!isDate(eventDate)}
                    onClick={() =>
                      patch((d) => {
                        d.marks = (d.marks ?? []).map((mark) =>
                          mark.id === eventMark ? { ...mark, color: eventColor } : mark,
                        )
                        d.events = addEvent(d.events, eventDate, eventMark, eventTitle || L('event'))
                      })
                    }
                  >
                    {L('addEvent')}
                  </button>
                  <ul>
                    {(cfg.events ?? []).map((event: EventEntry, i) => (
                      <li key={`${event.date}-${i}`}>
                        {event.date} · {event.mark}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3>{L('sickVacation')}</h3>
                  <DateField lang={lang} value={absenceDate} onChange={setAbsenceDate} invalid={Boolean(absenceDate) && !isDate(absenceDate)} />
                  <select value={absenceKind} onChange={(e) => setAbsenceKind(e.target.value as AbsenceKind)}>
                    <option value="sick">{L('sick')}</option>
                    <option value="vacation">{L('vacation')}</option>
                  </select>
                  <button
                    className="btn ghost"
                    disabled={!isDate(absenceDate)}
                    onClick={() =>
                      patch((d) => {
                        d.absences = addAbsence(d.absences, absenceDate, absenceKind)
                      })
                    }
                  >
                    {L('add')}
                  </button>
                  <ul>
                    {(cfg.absences ?? []).map((item: AbsenceEntry) => (
                      <li key={item.date}>
                        {item.date} · {item.kind === 'sick' ? L('sick') : L('vacation')}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <h3>{L('configuration')}</h3>
              <label className="field">
                {L('name')}
                <input value={cfg.profile.name} onChange={(e) => patch((d) => { d.profile.name = e.target.value })} />
              </label>
              <label className="field">
                {L('siteTitle')}
                <input value={cfg.site.title} onChange={(e) => patch((d) => applySiteTitle(d, e.target.value))} />
              </label>
              <div className="field">
                <span>{L('timezone')}</span>
                <ZonePicker
                  lang={lang}
                  value={cfg.profile.timezone}
                  onChange={(tz) =>
                    patch((d) => {
                      d.profile.timezone = tz
                      d.profile.timezoneLabel = timezoneLabel(tz)
                    })
                  }
                />
              </div>
              <label className="field">
                {L('pattern')}
                <select
                  value={
                    cfg.pattern.type === '2/2' && cfg.pattern.end <= cfg.pattern.start
                      ? '2/2-night'
                      : cfg.pattern.type
                  }
                  onChange={(e) => patch((d) => applyTemplateId(d, e.target.value))}
                >
                  {PATTERN_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label[lang]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {L('start')}
                <TimeField
                  value={cfg.pattern.start}
                  invalid={!isTime(cfg.pattern.start)}
                  onChange={(start) => patch((d) => { d.pattern.start = start })}
                />
              </label>
              <label className="field">
                {L('end')}
                <TimeField
                  value={cfg.pattern.end}
                  invalid={!isTime(cfg.pattern.end)}
                  onChange={(end) => patch((d) => { d.pattern.end = end })}
                />
              </label>
              {patternKind(cfg.pattern) === 'cycle' ? (
                <label className="field">
                  {L('cycleAnchor')}
                  <DateField
                    lang={lang}
                    value={cfg.pattern.anchorDate}
                    invalid={!isDate(cfg.pattern.anchorDate)}
                    onChange={(anchorDate) => patch((d) => { d.pattern.anchorDate = anchorDate })}
                  />
                </label>
              ) : null}
              {patternKind(cfg.pattern) === 'weekdays' ? (
                <div className="chips">
                  {WEEKDAYS.map((label, i) => (
                    <label key={label}>
                      <input
                        type="checkbox"
                        checked={(cfg.pattern.weekdays ?? [0, 1, 2, 3, 4]).includes(i)}
                        onChange={(e) =>
                          patch((d) => {
                            const cur = new Set(d.pattern.weekdays ?? [0, 1, 2, 3, 4])
                            if (e.target.checked) cur.add(i)
                            else cur.delete(i)
                            d.pattern.weekdays = [...cur].sort()
                            d.pattern.type = 'weekdays'
                          })
                        }
                      />
                      {L(label)}
                    </label>
                  ))}
                </div>
              ) : null}
              {patternKind(cfg.pattern) === 'dates' ? (
                <label className="field">
                  {L('workDates')}
                  <textarea
                    rows={3}
                    value={(cfg.pattern.workDates ?? []).join(', ')}
                    onChange={(e) =>
                      patch((d) => {
                        d.pattern.workDates = e.target.value.split(/[\s,;]+/).filter(Boolean)
                      })
                    }
                  />
                </label>
              ) : null}
              <div className="field">
                <span>{L('holidays')}</span>
                <HolidayChoices
                  lang={lang}
                  value={(cfg.settings.holidayPack ?? 'custom') as HolidayPack}
                  onChange={(pack) =>
                    patch((d) => {
                      d.settings.holidayPack = pack
                      d.features.holidays = pack !== 'none'
                    })
                  }
                />
              </div>
              <label className="field">
                {L('githubOrLink')}
                <input
                  defaultValue={cfg.site.repoUrl ?? cfg.profile.github ?? ''}
                  onBlur={(e) => patch((d) => applyHiddenPages(d, e.target.value, d.profile.name))}
                />
              </label>
              <div className="field">
                <span>{L('siteLanguages')}</span>
                <LanguageChoices
                  value={(cfg.settings.languages ?? ['ru', 'en']) as Lang[]}
                  onChange={(languages) => patch((d) => { d.settings.languages = languages })}
                />
              </div>
              <div className="field">
                <span>{L('siteThemes')}</span>
                <ThemeChoices
                  lang={lang}
                  value={(cfg.settings.themes ?? ['auto', 'light', 'dark']) as ThemeMode[]}
                  onChange={(themes) => patch((d) => { d.settings.themes = themes })}
                />
              </div>
              <div className="publish-box">
                <h3>{L('publishTitle')}</h3>
                <p className="muted">{L('publishHint')}</p>
                <label className="field">
                  {L('publishFolder')}
                  <input value={folder} readOnly />
                </label>
                <button
                  className="btn ghost"
                  onClick={() =>
                    void api.pickFolder().then(async (next) => {
                      if (!next) return
                      if (profile?.schedule_ready && profile.login) {
                        setStatus(L('downloadingCalendar'))
                        try {
                          const json = await api.cloneSchedule(next, profile.login, 'schedule')
                          const downloaded = JSON.parse(json) as CalendarConfig
                          downloaded.profile.timezoneLabel = timezoneLabel(downloaded.profile.timezone)
                          setCfg(downloaded)
                          setFolder(next)
                          if (activeId) await api.writeSchedule(activeId, downloaded.profile.name || 'Schedule', next, json)
                          setStatus(L('downloadedCalendar'))
                        } catch (error) {
                          setStatus(error instanceof Error ? error.message : String(error))
                        }
                        return
                      }
                      setFolder(next)
                    })
                  }
                >
                  {L('pickOtherFolder')}
                </button>
                {profile?.login ? (
                  <div className="profile-card">
                    {profile.avatar_url ? <img src={profile.avatar_url} alt="" width={40} height={40} /> : null}
                    <div>
                      <strong>{profile.name || profile.login}</strong>
                      <p className="muted">@{profile.login}</p>
                      <p className="muted">{profile.schedule_ready ? L('githubScheduleFound') : L('githubScheduleMissing')}</p>
                      {profile.repo_url ? (
                        <button className="linkish" onClick={() => void api.openUrl(profile.repo_url!)}>
                          {profile.repo_url}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <p className="muted">{L('githubNeedLogin')}</p>
                )}
                <label className="field">
                  {L('githubRepo')}
                  <input
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder={profile?.repo_url || 'https://github.com/you/schedule'}
                  />
                </label>
                <button className="btn ghost" onClick={() => void startGithubLogin()}>
                  {profile?.login ? L('githubProfile') : L('githubSignIn')}
                </button>
                <button className="btn" disabled={publishBusy || issues.length > 0} onClick={() => void publishCurrent()}>
                  {publishBusy
                    ? L('publishing')
                    : publishedOnce || publishResult || profile?.schedule_ready
                      ? L('updateGithub')
                      : L('publish')}
                </button>
                {publishLog.length ? (
                  <div className="publish-log">
                    <strong>{L('publishLog')}</strong>
                    {publishLog.map((line, index) => (
                      <p key={`${index}-${line}`}>{line}</p>
                    ))}
                  </div>
                ) : null}
                {publishResult ? (
                  <div className="publish-result">
                    <p>{publishResult.note}</p>
                    <button className="btn ghost" onClick={() => void api.openUrl(publishResult.repo_url)}>
                      {publishResult.repo_url}
                    </button>
                    <button className="btn" onClick={() => void api.openUrl(publishResult.site_url)}>
                      {publishResult.site_url}
                    </button>
                  </div>
                ) : null}
              </div>
              {issues.length ? <p className="muted">{issues.map((i) => i.message).join('; ')}</p> : null}
              {status ? <p className="muted">{status}</p> : null}
              <div className="actions">
                <button
                  className="btn ghost"
                  onClick={() => {
                    if (!activeId) return
                    void api.deleteSchedule(activeId).then(() => refresh())
                  }}
                >
                  {L('delete')}
                </button>
                <button className="btn" disabled={issues.length > 0} onClick={() => void saveCurrent()}>
                  {L('save')}
                </button>
              </div>
            </div>
            <Preview cfg={cfg} scheduleId={activeId} lang={lang} />
          </div>
        ) : !schedules.length ? (
          <div className="empty">
            <div>
              <img src={logo} alt="" width={72} height={72} />
              <h1>{L('createOwn')}</h1>
              <p>{L('createOwnHint')}</p>
              <GithubGate profile={profile} lang={lang} onSignIn={() => void startGithubLogin()} onOpen={(url) => void api.openUrl(url)} />
              {profile?.schedule_ready ? <p className="muted">{L('downloadCalendarHint')}</p> : null}
              <button className="btn" onClick={startWizard}>
                {profile?.schedule_ready ? L('downloadCalendar') : L('createOwn')}
              </button>
            </div>
          </div>
        ) : (
          <div className="library">
            <div className="library-head">
              <h1>{L('mySchedules')}</h1>
              <button className="btn" onClick={startWizard}>
                {profile?.schedule_ready ? L('downloadCalendar') : L('createSchedule')}
              </button>
            </div>
            <GithubGate profile={profile} lang={lang} onSignIn={() => void startGithubLogin()} onOpen={(url) => void api.openUrl(url)} />
            {status ? <p className="muted">{status}</p> : null}
            <p className="muted library-lead">{L('libraryLead')}</p>
            {update?.newer ? <div className="banner">{L('newerAvailable')} {formatVersion(update.latest)}. {L('updateBanner')}</div> : null}
            <div className="library-grid">
              {schedules.map((item) => (
                <article key={item.id} className="schedule-card">
                  <img src={logo} alt="" width={36} height={36} />
                  <h2>{item.name}</h2>
                  <p className="muted">{item.folder || L('folderMissing')}</p>
                  <div className="card-actions">
                    <button className="btn" onClick={() => void openSchedule(item.id)}>
                      {L('open')}
                    </button>
                    <button
                      className="btn ghost"
                      onClick={() => void api.deleteSchedule(item.id).then(() => refresh())}
                    >
                      {L('delete')}
                    </button>
                  </div>
                </article>
              ))}
              <button className="schedule-card create" onClick={startWizard}>
                <strong>{L('createAnother')}</strong>
                <span className="muted">{L('createAnotherHint')}</span>
              </button>
            </div>
          </div>
        )}
      </main>
      {loginOpen ? (
        <div className="login-modal">
          <div className="login-card">
            <h2>{L('githubLoginTitle')}</h2>
            <p className="muted">{loginAccounts.length ? L('githubSavedAccounts') : loginManual ? L('githubManualHint') : L('githubLoginHint')}</p>
            {loginError ? <p className="muted">{loginError}</p> : null}
            {loginAccounts.map((account) => (
              <button key={account} className="btn" onClick={() => void useSavedGithubAccount(account)}>
                {account}
              </button>
            ))}
            {loginAccounts.length ? (
              <button className="btn ghost" onClick={() => void startGithubLogin(true)}>
                {L('githubOtherAccount')}
              </button>
            ) : null}
            {loginCode ? (
              <p>
                {L('githubLoginCode')}: <strong>{loginCode}</strong>
              </p>
            ) : null}
            {loginManual ? (
              <>
                <button className="btn" onClick={() => void api.openUrl('https://github.com/settings/tokens/new?scopes=repo&description=schedule')}>
                  {L('githubOpenToken')}
                </button>
                <label className="field">
                  {L('githubToken')}
                  <input type="password" value={githubToken} onChange={(e) => setGithubToken(e.target.value)} placeholder="ghp_..." />
                </label>
                <button
                  className="btn"
                  onClick={() => {
                    if (!githubToken.trim()) return
                    void api.saveGithubToken(githubToken.trim()).then(() => loadProfile()).then(() => {
                      setLoginOpen(false)
                    })
                  }}
                >
                  {L('save')}
                </button>
              </>
            ) : null}
            <button className="btn ghost" onClick={() => setLoginOpen(false)}>
              {L('back')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function GithubGate({
  profile,
  lang,
  onSignIn,
  onOpen,
}: {
  profile: GithubProfile | null
  lang: UiLang
  onSignIn: () => void
  onOpen: (url: string) => void
}) {
  const L = (key: UiKey) => t(lang, key)
  if (!profile?.login) {
    return (
      <div className="profile-card home-profile">
        <div>
          <strong>{L('githubProfile')}</strong>
          <p className="muted">{L('githubNeedLogin')}</p>
          <button className="btn" onClick={onSignIn}>
            {L('githubSignIn')}
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="profile-card home-profile">
      {profile.avatar_url ? <img src={profile.avatar_url} alt="" width={48} height={48} /> : null}
      <div>
        <strong>{profile.name || profile.login}</strong>
        <p className="muted">@{profile.login}</p>
        <p className="muted">{profile.schedule_ready ? L('githubScheduleFound') : L('githubScheduleMissing')}</p>
        {profile.repo_url ? (
          <button className="linkish" onClick={() => onOpen(profile.repo_url!)}>
            {profile.repo_url}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function missingFields(step: number, draft: WizardDraft, lang: UiLang) {
  const missing: string[] = []
  if (step === 0 && !draft.folder) missing.push(t(lang, 'fieldFolder'))
  if (step === 1) {
    if (!draft.name.trim()) missing.push(t(lang, 'fieldName'))
    if (!draft.github.trim() && !draft.photoPath) missing.push(t(lang, 'fieldPhoto'))
  }
  if (step === 2 && !draft.timezone.trim()) missing.push(t(lang, 'fieldTimezone'))
  if (step === 3) {
    const template = PATTERN_TEMPLATES.find((item) => item.id === draft.templateId)
    if (!isTime(draft.start)) missing.push(t(lang, 'fieldStart'))
    if (!isTime(draft.end)) missing.push(t(lang, 'fieldEnd'))
    if (!isDate(draft.anchorDate)) missing.push(t(lang, 'fieldAnchor'))
    if (template?.kind === 'weekdays' && draft.weekdays.length === 0) missing.push(t(lang, 'fieldWeekdays'))
    if (template?.kind === 'dates') {
      const dates = draft.workDates.split(/[\s,;]+/).filter(Boolean)
      if (!dates.length || dates.some((date) => !isDate(date))) missing.push(t(lang, 'fieldDates'))
    }
  }
  if (step === 5) {
    if (!draft.languages.length) missing.push(t(lang, 'fieldLanguages'))
    if (!draft.themes.length) missing.push(t(lang, 'fieldThemes'))
  }
  if (step === 6 && !draft.title.trim()) missing.push(t(lang, 'fieldTitle'))
  return missing
}

function Wizard({
  step,
  draft,
  status,
  onDraft,
  onStep,
  onCancel,
  onFinish,
  lang,
}: {
  step: number
  draft: WizardDraft
  status: string
  onDraft: (draft: WizardDraft) => void
  onStep: (step: number) => void
  onCancel: () => void
  onFinish: () => void
  lang: UiLang
}) {
  const set = (patch: Partial<WizardDraft>) => onDraft({ ...draft, ...patch })
  const template = PATTERN_TEMPLATES.find((item) => item.id === draft.templateId)
  const L = (key: UiKey) => t(lang, key)
  const [formError, setFormError] = useState('')
  const missing = missingFields(step, draft, lang)
  const showMissing = Boolean(formError)

  function goNext() {
    const fields = missingFields(step, draft, lang)
    if (fields.length) {
      setFormError(`${L('missingForms')}: ${fields.join(', ')}`)
      return
    }
    setFormError('')
    onStep(step + 1)
  }

  function finish() {
    const fields = missingFields(step, draft, lang)
    if (fields.length) {
      setFormError(`${L('missingForms')}: ${fields.join(', ')}`)
      return
    }
    setFormError('')
    onFinish()
  }

  return (
    <div className="wizard panel">
      <div className="steps">
        {STEPS.map((label, i) => (
          <span key={label} className={i <= step ? 'on' : ''} title={L(label)} />
        ))}
      </div>
      <p className="kicker">
        {L('step')} {step + 1} {L('of')} {STEPS.length}
      </p>
      <h2>{L(STEPS[step]!)}</h2>
      {step === 0 ? (
        <div className="folder-card">
          <p className="muted">{L('folderHint')}</p>
          <button
            className="btn"
            onClick={() => void api.pickFolder().then((folder) => folder && set({ folder }))}
          >
            {L('pickFolder')}
          </button>
          <p className={draft.folder ? 'folder-path' : showMissing ? 'form-error' : 'muted'}>
            {draft.folder || L('folderEmpty')}
          </p>
        </div>
      ) : null}
      {step === 1 ? (
        <>
          <label className="field">
            {L('name')}
            <input
              className={showMissing && !draft.name.trim() ? 'invalid' : ''}
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
            />
          </label>
          <label className="field">
            {L('githubLogin')}
            <input value={draft.github} onChange={(e) => set({ github: e.target.value })} placeholder="https://github.com/you/calendar" />
          </label>
          <label className="field">
            {L('otherLink')}
            <input value={draft.linkUrl} onChange={(e) => set({ linkUrl: e.target.value })} placeholder="https://t.me/you" />
          </label>
          <label className="field">
            {L('linkLabel')}
            <input value={draft.linkLabel} onChange={(e) => set({ linkLabel: e.target.value })} />
          </label>
          <button className="btn ghost" onClick={() => void api.pickImage().then((photoPath) => photoPath && set({ photoPath }))}>
            {L('pickPhoto')}
          </button>
          <p className={showMissing && !draft.github.trim() && !draft.photoPath ? 'form-error' : 'muted'}>
            {draft.photoPath || L('photoRequired')}
          </p>
        </>
      ) : null}
      {step === 2 ? (
        <div className="field">
          <span>{L('timezone')}</span>
          <p className="muted">{L('zoneHint')}</p>
          <ZonePicker lang={lang} value={draft.timezone} onChange={(timezone) => set({ timezone })} />
        </div>
      ) : null}
      {step === 3 ? (
        <>
          <label className="field">
            {L('template')}
            <select
              value={draft.templateId}
              onChange={(e) => {
                const next = PATTERN_TEMPLATES.find((t) => t.id === e.target.value)
                set({
                  templateId: e.target.value,
                  start: next?.start ?? draft.start,
                  end: next?.end ?? draft.end,
                  weekdays: next?.weekdays ?? draft.weekdays,
                })
              }}
            >
              {PATTERN_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label[lang]}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">{template?.hint[lang]}</p>
          <label className="field">
            {L('workStart')}
            <TimeField value={draft.start} invalid={showMissing && !isTime(draft.start)} onChange={(start) => set({ start })} />
          </label>
          <label className="field">
            {L('workEnd')}
            <TimeField value={draft.end} invalid={showMissing && !isTime(draft.end)} onChange={(end) => set({ end })} />
          </label>
          <label className="field">
            {L('firstWorkDay')}
            <DateField
              lang={lang}
              value={draft.anchorDate}
              invalid={showMissing && !isDate(draft.anchorDate)}
              onChange={(anchorDate) => set({ anchorDate })}
            />
          </label>
          {template?.kind === 'weekdays' ? (
            <div className="chips">
              {WEEKDAYS.map((label, i) => (
                <label key={label}>
                  <input
                    type="checkbox"
                    checked={draft.weekdays.includes(i)}
                    onChange={(e) =>
                      set({
                        weekdays: e.target.checked ? [...draft.weekdays, i] : draft.weekdays.filter((d) => d !== i),
                      })
                    }
                  />
                  {L(label)}
                </label>
              ))}
            </div>
          ) : null}
          {template?.kind === 'dates' ? (
            <label className="field">
              {L('workDatesComma')}
              <textarea
                rows={3}
                className={showMissing && missing.includes(L('fieldDates')) ? 'invalid' : ''}
                value={draft.workDates}
                onChange={(e) => set({ workDates: e.target.value.replace(/[^\d,\s-]/g, '') })}
              />
            </label>
          ) : null}
        </>
      ) : null}
      {step === 4 ? (
        <>
          <p className="muted">{L('holidayHint')}</p>
          <HolidayChoices lang={lang} value={draft.holidayPack} onChange={(holidayPack) => set({ holidayPack })} />
        </>
      ) : null}
      {step === 5 ? (
        <>
          <p className="muted">{L('languageHint')}</p>
          <LanguageChoices value={draft.languages} onChange={(languages) => set({ languages })} />
          <p className="muted" style={{ marginTop: 20 }}>
            {L('themeHint')}
          </p>
          <ThemeChoices lang={lang} value={draft.themes} onChange={(themes) => set({ themes })} />
        </>
      ) : null}
      {step === 6 ? (
        <label className="field">
          {L('siteTitle')}
          <input
            className={showMissing && !draft.title.trim() ? 'invalid' : ''}
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
      ) : null}
      {formError ? <p className="form-error">{formError}</p> : null}
      {formError && missing.length ? (
        <ul className="missing-list">
          {missing.map((field) => (
            <li key={field}>{field}</li>
          ))}
        </ul>
      ) : null}
      {status ? <p className="muted">{status}</p> : null}
      <div className="actions">
        <button
          className="btn ghost"
          onClick={() => {
            setFormError('')
            if (step === 0) onCancel()
            else onStep(step - 1)
          }}
        >
          {L('back')}
        </button>
        {step < STEPS.length - 1 ? (
          <button className="btn" onClick={goNext}>
            {L('next')}
          </button>
        ) : (
          <button className="btn" onClick={finish}>
            {L('create')}
          </button>
        )}
      </div>
    </div>
  )
}

function SettingsPanel({
  section,
  onSection,
  settings,
  update,
  notes,
  version,
  status,
  onTheme,
  onAuto,
  onOpenRepo,
  lang,
  onLanguage,
}: {
  section: SettingsSection
  onSection: (section: SettingsSection) => void
  settings: LauncherSettings
  update: UpdateInfo | null
  notes: string
  version: string
  status: string
  onTheme: (theme: string) => void
  onAuto: (auto: boolean) => void
  onOpenRepo: () => void
  lang: UiLang
  onLanguage: (language: UiLang) => void
}) {
  const L = (key: UiKey) => t(lang, key)
  return (
    <div className="settings-shell">
      <nav className="settings-nav">
        <h2>{L('launcherSettings')}</h2>
        <button className={section === 'appearance' ? 'active' : ''} onClick={() => onSection('appearance')}>
          {L('appearance')}
        </button>
        <button className={section === 'updates' ? 'active' : ''} onClick={() => onSection('updates')}>
          {L('updates')}
        </button>
        <button className={section === 'about' ? 'active' : ''} onClick={() => onSection('about')}>
          {L('about')}
        </button>
      </nav>
      <div className="settings-body">
        {section === 'appearance' ? (
          <div className="panel">
            <h2>{L('appearance')}</h2>
            <p className="muted">{L('appearanceHint')}</p>
            <div className="choice-grid">
              {[
                { id: 'auto', title: L('auto'), hint: L('autoHint') },
                { id: 'light', title: L('light'), hint: L('lightHint') },
                { id: 'dark', title: L('dark'), hint: L('darkHint') },
              ].map((item) => (
                <button
                  key={item.id}
                  className={settings.theme === item.id ? 'choice theme on' : 'choice theme'}
                  onClick={() => onTheme(item.id)}
                >
                  <span className={`theme-swatch ${item.id}`} />
                  <span className="choice-title">{item.title}</span>
                  <span className="choice-hint">{item.hint}</span>
                </button>
              ))}
            </div>
            <p className="muted" style={{ marginTop: 16 }}>{L('launcherLanguage')}</p>
            <div className="choice-grid">
              <button className={lang === 'ru' ? 'choice on' : 'choice'} onClick={() => onLanguage('ru')}>
                <span className="choice-title">Русский</span>
              </button>
              <button className={lang === 'en' ? 'choice on' : 'choice'} onClick={() => onLanguage('en')}>
                <span className="choice-title">English</span>
              </button>
            </div>
          </div>
        ) : null}
        {section === 'updates' ? (
          <div className="panel">
            <h2>{L('updates')}</h2>
            <label className="check-row">
              <input type="checkbox" checked={settings.auto_update} onChange={(e) => onAuto(e.target.checked)} />
              {L('autoUpdate')}
            </label>
            <p className="muted">
              {L('currentVersion')} {formatVersion(update?.current ?? version)}
              {update?.newer
                ? `. ${L('newerAvailable')} ${formatVersion(update.latest)}. ${L('willInstall')}`
                : `. ${L('upToDate')}`}
            </p>
            {status ? <p className="muted">{status}</p> : null}
            <h3>{L('releaseNotes')}</h3>
            <Markdown source={notes} />
          </div>
        ) : null}
        {section === 'about' ? (
          <div className="about-stack">
            <section className="about-hero">
              <img src={logo} alt="" width={72} height={72} />
              <div>
                <h2>schedule</h2>
                <p>{L('aboutIntro')}</p>
              </div>
            </section>
            <section className="about-card">
              <h3>{L('aboutDoes')}</h3>
              <p>{L('aboutDoesBody')}</p>
            </section>
            <section className="about-meta">
              <div>
                <div className="about-label">{L('version')}</div>
                <div>{formatVersion(version)}</div>
              </div>
              <div>
                <div className="about-label">{L('author')}</div>
                <button className="linkish" onClick={onOpenRepo}>
                  krwg
                </button>
              </div>
              <div>
                <div className="about-label">{L('year')}</div>
                <div>2026</div>
              </div>
              <div>
                <div className="about-label">{L('license')}</div>
                <div>MIT</div>
              </div>
            </section>
            <section className="about-repo">
              <div>
                <div className="about-label">{L('repository')}</div>
                <div>github.com/krwg/schedule</div>
              </div>
              <button className="btn ghost" onClick={onOpenRepo}>
                {L('openGithub')}
              </button>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  )
}
