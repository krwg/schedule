import { useMemo, useState } from 'react'
import current from '../../calendar.config.json'
import example from '../../calendar.config.example.json'
import type { CalendarConfig, DutyEntry, EventEntry, HolidayEntry, Lang, MarkDef } from '../config/types'
import { applyPagesTarget, pagesFromRepoUrl } from '../config/pages'
import { validateCalendar } from '../config/validate'
import { indexEvents, localizedText } from '../engine/events'
import { buildDuties, buildShifts, indexStarts, todayInZone } from '../engine/schedule'
import { parseYmd } from '../engine/time'
import { MonthView } from '../site/components/MonthView'

const CONFIG_URL = `${import.meta.env.BASE_URL}__calendar-config`

function cloneConfig(value: CalendarConfig): CalendarConfig {
  return JSON.parse(JSON.stringify(value)) as CalendarConfig
}

function downloadJson(cfg: CalendarConfig) {
  const blob = new Blob([`${JSON.stringify(cfg, null, 2)}\n`], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'calendar.config.json'
  a.click()
  URL.revokeObjectURL(url)
}

export default function SetupApp() {
  const [lang, setLang] = useState<Lang>('ru')
  const [cfg, setCfg] = useState<CalendarConfig>(() => cloneConfig(current as CalendarConfig))
  const [status, setStatus] = useState('')
  const ru = lang === 'ru'
  const issues = useMemo(() => validateCalendar(cfg), [cfg])
  const shifts = useMemo(() => (issues.length ? [] : buildShifts(cfg)), [cfg, issues.length])
  const duties = useMemo(() => (issues.length ? [] : buildDuties(cfg)), [cfg, issues.length])
  const starts = useMemo(() => indexStarts(shifts), [shifts])
  const dutyStarts = useMemo(() => indexStarts(duties), [duties])
  const eventsByDate = useMemo(() => indexEvents(cfg.events), [cfg.events])
  const [repoInput, setRepoInput] = useState(cfg.site.repoUrl ?? '')
  const today = useMemo(() => {
    try {
      return todayInZone(cfg)
    } catch {
      return cfg.pattern.from
    }
  }, [cfg])
  const cursor = parseYmd(today)
  const githubOn = cfg.profile.github != null

  function patch(next: (draft: CalendarConfig) => void) {
    setCfg((prev) => {
      const draft = cloneConfig(prev)
      next(draft)
      return draft
    })
  }

  async function saveLocal() {
    if (issues.length) {
      setStatus(ru ? 'Сначала исправьте ошибки.' : 'Fix the errors first.')
      return
    }
    try {
      const res = await fetch(CONFIG_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      })
      if (!res.ok) throw new Error(await res.text())
      setStatus(ru ? 'Сохранено в calendar.config.json. Обновите календарь.' : 'Saved to calendar.config.json. Reload the calendar.')
    } catch {
      downloadJson(cfg)
      setStatus(
        ru
          ? 'Локальная запись недоступна. Файл скачан — положите его в корень репозитория.'
          : 'Local save is unavailable. The file was downloaded; put it in the repo root.',
      )
    }
  }

  function onLoadFile(file: File) {
    file.text().then((text) => {
      const parsed = JSON.parse(text) as CalendarConfig
      setCfg(cloneConfig(parsed))
      setStatus(ru ? 'Файл загружен в форму.' : 'File loaded into the form.')
    }).catch(() => {
      setStatus(ru ? 'Не удалось прочитать JSON.' : 'Could not read JSON.')
    })
  }

  return (
    <div className="setup-page">
      <div className="setup-shell">
        <header className="setup-head">
          <h1>{ru ? 'Личное расписание' : 'Personal schedule'}</h1>
          <p>
            {ru
              ? 'Вставьте ссылку на репозиторий, вбейте график и скачайте конфиг. Дальше: положить файл в репозиторий, включить GitHub Pages через Actions и запушить.'
              : 'Paste the repository link, enter the roster, and download the config. Then put the file in the repo, enable GitHub Pages with Actions, and push.'}
          </p>
        </header>

        <div className="setup-actions">
          <button type="button" onClick={() => setLang(ru ? 'en' : 'ru')}>
            {ru ? 'English' : 'Русский'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              const next = cloneConfig(example as CalendarConfig)
              setCfg(next)
              setRepoInput(next.site.repoUrl ?? '')
              setStatus(ru ? 'Загружен example.' : 'Loaded the example config.')
            }}
          >
            {ru ? 'Пример' : 'Example'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              const next = cloneConfig(current as CalendarConfig)
              setCfg(next)
              setRepoInput(next.site.repoUrl ?? '')
            }}
          >
            {ru ? 'Текущий файл' : 'Current file'}
          </button>
          <label className="setup-file-btn">
            {ru ? 'Открыть JSON' : 'Open JSON'}
            <input
              className="setup-file"
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onLoadFile(file)
                e.target.value = ''
              }}
            />
          </label>
          <button type="button" onClick={saveLocal}>
            {ru ? 'Сохранить / скачать' : 'Save / download'}
          </button>
          <a className="setup-note" href={import.meta.env.BASE_URL}>
            {ru ? 'Открыть календарь' : 'Open calendar'}
          </a>
        </div>
        {status ? <p className="setup-note">{status}</p> : null}
        {issues.length ? (
          <p className="setup-issues">{issues.map((i) => `${i.path}: ${i.message}`).join('\n')}</p>
        ) : (
          <p className="setup-note">{ru ? 'Конфиг валиден.' : 'Config is valid.'}</p>
        )}

        <div className="setup-grid">
          <div className="setup-card">
            <h2>{ru ? 'Профиль и сайт' : 'Profile and site'}</h2>
            <div className="setup-fields">
              <label className="setup-span">
                {ru ? 'Ссылка на репозиторий GitHub' : 'GitHub repository URL'}
                <input
                  value={repoInput}
                  placeholder="https://github.com/you/personal-calendar"
                  onChange={(e) => {
                    const value = e.target.value
                    setRepoInput(value)
                    const target = pagesFromRepoUrl(value)
                    if (!target) return
                    patch((d) => {
                      applyPagesTarget(d, target, d.profile.github != null)
                    })
                  }}
                />
              </label>
              <label>
                {ru ? 'Имя' : 'Name'}
                <input value={cfg.profile.name} onChange={(e) => patch((d) => { d.profile.name = e.target.value })} />
              </label>
              <label>
                {ru ? 'Заголовок сайта' : 'Site title'}
                <input value={cfg.site.title} onChange={(e) => patch((d) => { d.site.title = e.target.value })} />
              </label>
              <label>
                {ru ? 'Часовой пояс' : 'Timezone'}
                <input value={cfg.profile.timezone} onChange={(e) => patch((d) => { d.profile.timezone = e.target.value })} />
              </label>
              <label>
                {ru ? 'Подпись пояса' : 'Timezone label'}
                <input
                  value={cfg.profile.timezoneLabel}
                  onChange={(e) => patch((d) => { d.profile.timezoneLabel = e.target.value })}
                />
              </label>
              <label>
                basePath
                <input value={cfg.site.basePath} onChange={(e) => patch((d) => { d.site.basePath = e.target.value })} />
              </label>
              <label>
                siteUrl
                <input value={cfg.site.siteUrl} onChange={(e) => patch((d) => { d.site.siteUrl = e.target.value })} />
              </label>
              <label>
                storagePrefix
                <input
                  value={cfg.site.storagePrefix}
                  onChange={(e) => patch((d) => { d.site.storagePrefix = e.target.value })}
                />
              </label>
              <label>
                repoUrl
                <input
                  value={cfg.site.repoUrl ?? ''}
                  onChange={(e) => patch((d) => {
                    const value = e.target.value.trim()
                    if (value) d.site.repoUrl = value
                    else delete d.site.repoUrl
                  })}
                />
              </label>
            </div>
            <label className="setup-check">
              <input
                type="checkbox"
                checked={githubOn}
                onChange={(e) => patch((d) => {
                  if (e.target.checked) d.profile.github = d.profile.github || ''
                  else delete d.profile.github
                })}
              />
              {ru ? 'Показывать GitHub' : 'Show GitHub'}
            </label>
            {githubOn ? (
              <div className="setup-fields">
                <label>
                  GitHub
                  <input
                    value={cfg.profile.github ?? ''}
                    onChange={(e) => patch((d) => { d.profile.github = e.target.value })}
                  />
                </label>
                <label>
                  avatarUrl
                  <input
                    value={cfg.profile.avatarUrl ?? ''}
                    onChange={(e) => patch((d) => {
                      const value = e.target.value.trim()
                      if (value) d.profile.avatarUrl = value
                      else delete d.profile.avatarUrl
                    })}
                  />
                </label>
              </div>
            ) : null}

            <h2>{ru ? 'График' : 'Roster'}</h2>
            <div className="setup-fields">
              <label>
                anchorDate
                <input type="date" value={cfg.pattern.anchorDate} onChange={(e) => patch((d) => { d.pattern.anchorDate = e.target.value })} />
              </label>
              <label>
                {ru ? 'Начало недели' : 'Week starts'}
                <select
                  value={cfg.settings.weekStartsOn}
                  onChange={(e) => patch((d) => { d.settings.weekStartsOn = Number(e.target.value) as 0 | 1 })}
                >
                  <option value={1}>{ru ? 'Понедельник' : 'Monday'}</option>
                  <option value={0}>{ru ? 'Воскресенье' : 'Sunday'}</option>
                </select>
              </label>
              <label>
                workDays
                <input type="number" min={1} value={cfg.pattern.workDays} onChange={(e) => patch((d) => { d.pattern.workDays = Number(e.target.value) })} />
              </label>
              <label>
                offDays
                <input type="number" min={1} value={cfg.pattern.offDays} onChange={(e) => patch((d) => { d.pattern.offDays = Number(e.target.value) })} />
              </label>
              <label>
                {ru ? 'Начало смены' : 'Shift start'}
                <input type="time" value={cfg.pattern.start} onChange={(e) => patch((d) => { d.pattern.start = e.target.value })} />
              </label>
              <label>
                {ru ? 'Конец смены' : 'Shift end'}
                <input type="time" value={cfg.pattern.end} onChange={(e) => patch((d) => { d.pattern.end = e.target.value })} />
              </label>
              <label>
                from
                <input type="date" value={cfg.pattern.from} onChange={(e) => patch((d) => { d.pattern.from = e.target.value })} />
              </label>
              <label>
                until
                <input type="date" value={cfg.pattern.until} onChange={(e) => patch((d) => { d.pattern.until = e.target.value })} />
              </label>
            </div>
            <p className="setup-note">
              {ru
                ? 'Если конец позже начала — дневная смена. Если конец раньше или равен началу — ночь, утро следующего дня будет полоской.'
                : 'If the end is after the start, the shift is daytime. If the end is earlier or equal, it is overnight and the next morning is a stripe.'}
            </p>

            <h2>{ru ? 'По желанию' : 'Optional'}</h2>
            {([
              ['seasons', ru ? 'Зимние отметки' : 'Winter marks'],
              ['holidays', ru ? 'Праздники' : 'Holidays'],
              ['pwa', 'PWA'],
              ['ics', 'ICS'],
            ] as const).map(([key, label]) => (
              <label key={key} className="setup-check">
                <input
                  type="checkbox"
                  checked={cfg.features[key]}
                  onChange={(e) => patch((d) => { d.features[key] = e.target.checked })}
                />
                {label}
              </label>
            ))}

            <h2>{ru ? 'Дежурства' : 'Duties'}</h2>
            <p className="setup-note">
              {ru ? 'Жёлтый цвет. Независимы от цикла смен.' : 'Shown in yellow. Independent of the shift cycle.'}
            </p>
            {(cfg.duties ?? []).map((duty, i) => (
              <div className="setup-row" key={`${duty.date}-${i}`}>
                <label>
                  {ru ? 'Дата' : 'Date'}
                  <input
                    type="date"
                    value={duty.date}
                    onChange={(e) => patch((d) => { d.duties![i]!.date = e.target.value })}
                  />
                </label>
                <label>
                  {ru ? 'С' : 'From'}
                  <input
                    type="time"
                    value={duty.start}
                    onChange={(e) => patch((d) => { d.duties![i]!.start = e.target.value })}
                  />
                </label>
                <label>
                  {ru ? 'До' : 'To'}
                  <input
                    type="time"
                    value={duty.end}
                    onChange={(e) => patch((d) => { d.duties![i]!.end = e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => patch((d) => { d.duties = (d.duties ?? []).filter((_, idx) => idx !== i) })}
                >
                  {ru ? 'Убрать' : 'Remove'}
                </button>
              </div>
            ))}
            <div className="setup-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => patch((d) => {
                  const row: DutyEntry = { date: d.pattern.from, start: '09:00', end: '18:00' }
                  d.duties = [...(d.duties ?? []), row]
                })}
              >
                {ru ? 'Добавить дежурство' : 'Add duty'}
              </button>
            </div>

            <h2>{ru ? 'Метки и события' : 'Marks and events'}</h2>
            <p className="setup-note">
              {ru
                ? 'Свои цвета для любых мероприятий. Они не меняют статус смены.'
                : 'Custom colors for any extra events. They do not change shift status.'}
            </p>
            {(cfg.marks ?? []).map((mark, i) => (
              <div className="setup-row" key={`${mark.id}-${i}`}>
                <label>
                  id
                  <input value={mark.id} onChange={(e) => patch((d) => { d.marks![i]!.id = e.target.value })} />
                </label>
                <label>
                  {ru ? 'Цвет' : 'Color'}
                  <input type="color" value={mark.color.length === 7 ? mark.color : '#c45c26'} onChange={(e) => patch((d) => { d.marks![i]!.color = e.target.value })} />
                </label>
                <label>
                  {ru ? 'Подпись' : 'Label'}
                  <input
                    value={localizedText(mark.label, 'ru', mark.id)}
                    onChange={(e) => patch((d) => {
                      const current = d.marks![i]!
                      current.label = typeof current.label === 'string'
                        ? e.target.value
                        : { ...current.label, ru: e.target.value, en: current.label.en || e.target.value }
                    })}
                  />
                </label>
                <button type="button" className="ghost" onClick={() => patch((d) => { d.marks = (d.marks ?? []).filter((_, idx) => idx !== i) })}>
                  {ru ? 'Убрать' : 'Remove'}
                </button>
              </div>
            ))}
            <div className="setup-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => patch((d) => {
                  const row: MarkDef = { id: `mark${(d.marks ?? []).length + 1}`, color: '#c45c26', label: { en: 'Event', ru: 'Событие' } }
                  d.marks = [...(d.marks ?? []), row]
                })}
              >
                {ru ? 'Добавить метку' : 'Add mark'}
              </button>
            </div>
            {(cfg.events ?? []).map((event, i) => (
              <div className="setup-row" key={`${event.date}-${i}`}>
                <label>
                  {ru ? 'Дата' : 'Date'}
                  <input type="date" value={event.date} onChange={(e) => patch((d) => { d.events![i]!.date = e.target.value })} />
                </label>
                <label>
                  {ru ? 'Метка' : 'Mark'}
                  <select value={event.mark} onChange={(e) => patch((d) => { d.events![i]!.mark = e.target.value })}>
                    {(cfg.marks ?? []).map((mark) => (
                      <option key={mark.id} value={mark.id}>{mark.id}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {ru ? 'Название' : 'Title'}
                  <input
                    value={typeof event.title === 'string' ? event.title : event.title?.ru ?? ''}
                    onChange={(e) => patch((d) => { d.events![i]!.title = e.target.value })}
                  />
                </label>
                <button type="button" className="ghost" onClick={() => patch((d) => { d.events = (d.events ?? []).filter((_, idx) => idx !== i) })}>
                  {ru ? 'Убрать' : 'Remove'}
                </button>
              </div>
            ))}
            <div className="setup-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => patch((d) => {
                  const mark = d.marks?.[0]?.id ?? 'event'
                  if (!d.marks?.length) d.marks = [{ id: 'event', color: '#c45c26', label: { en: 'Event', ru: 'Событие' } }]
                  const row: EventEntry = { date: d.pattern.from, mark, title: ru ? 'Событие' : 'Event' }
                  d.events = [...(d.events ?? []), row]
                })}
              >
                {ru ? 'Добавить событие' : 'Add event'}
              </button>
            </div>

            <h2>timeOverrides</h2>
            {Object.entries(cfg.timeOverrides ?? {}).map(([ymd, times]) => (
              <div className="setup-row" key={ymd}>
                <label>
                  {ru ? 'Дата старта' : 'Start date'}
                  <input
                    type="date"
                    value={ymd}
                    onChange={(e) => patch((d) => {
                      const next = { ...(d.timeOverrides ?? {}) }
                      const row = next[ymd]
                      delete next[ymd]
                      if (row) next[e.target.value] = row
                      d.timeOverrides = next
                    })}
                  />
                </label>
                <label>
                  {ru ? 'С' : 'From'}
                  <input
                    type="time"
                    value={times.start}
                    onChange={(e) => patch((d) => { d.timeOverrides![ymd] = { ...times, start: e.target.value } })}
                  />
                </label>
                <label>
                  {ru ? 'До' : 'To'}
                  <input
                    type="time"
                    value={times.end}
                    onChange={(e) => patch((d) => { d.timeOverrides![ymd] = { ...times, end: e.target.value } })}
                  />
                </label>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => patch((d) => {
                    const next = { ...(d.timeOverrides ?? {}) }
                    delete next[ymd]
                    d.timeOverrides = next
                  })}
                >
                  {ru ? 'Убрать' : 'Remove'}
                </button>
              </div>
            ))}
            <div className="setup-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => patch((d) => {
                  d.timeOverrides = {
                    ...(d.timeOverrides ?? {}),
                    '': { start: d.pattern.start, end: d.pattern.end },
                  }
                })}
              >
                {ru ? 'Добавить override' : 'Add override'}
              </button>
            </div>

            {cfg.features.holidays ? (
              <>
                <h2>{ru ? 'Праздники' : 'Holidays'}</h2>
                {cfg.holidays.map((holiday, i) => (
                  <div className="setup-fields" key={`${holiday.id}-${i}`}>
                    <label>
                      id
                      <input value={holiday.id} onChange={(e) => patch((d) => { d.holidays[i]!.id = e.target.value })} />
                    </label>
                    <label>
                      mark
                      <select
                        value={holiday.mark}
                        onChange={(e) => patch((d) => { d.holidays[i]!.mark = e.target.value as HolidayEntry['mark'] })}
                      >
                        <option value="tree">tree</option>
                        <option value="spark">spark</option>
                      </select>
                    </label>
                    <label>
                      {ru ? 'Месяц' : 'Month'}
                      <input type="number" min={1} max={12} value={holiday.month ?? 1} onChange={(e) => patch((d) => { d.holidays[i]!.month = Number(e.target.value) })} />
                    </label>
                    <label>
                      {ru ? 'День' : 'Day'}
                      <input type="number" min={1} max={31} value={holiday.day ?? 1} onChange={(e) => patch((d) => { d.holidays[i]!.day = Number(e.target.value) })} />
                    </label>
                    <label>
                      EN
                      <input
                        value={localizedText(holiday.title, 'en', holiday.id)}
                        onChange={(e) => patch((d) => {
                          const current = d.holidays[i]!
                          current.title = typeof current.title === 'string'
                            ? { en: e.target.value, ru: current.title }
                            : { ...current.title, en: e.target.value }
                        })}
                      />
                    </label>
                    <label>
                      RU
                      <input
                        value={localizedText(holiday.title, 'ru', holiday.id)}
                        onChange={(e) => patch((d) => {
                          const current = d.holidays[i]!
                          current.title = typeof current.title === 'string'
                            ? { ru: e.target.value, en: current.title }
                            : { ...current.title, ru: e.target.value }
                        })}
                      />
                    </label>
                  </div>
                ))}
              </>
            ) : null}
          </div>

          <aside className="setup-card setup-preview">
            <h2>{ru ? 'Календарь' : 'Calendar'}</h2>
            <p className="setup-note">
              {cfg.profile.name} · {cfg.profile.timezoneLabel}
            </p>
            {issues.length ? (
              <p className="setup-note">{ru ? 'Превью появится после исправления ошибок.' : 'Preview appears after the config is valid.'}</p>
            ) : (
              <MonthView
                year={cursor.y}
                month={cursor.m}
                weekStartsOn={cfg.settings.weekStartsOn}
                lang={lang}
                today={today}
                selected={today}
                starts={starts}
                dutyStarts={dutyStarts}
                season={null}
                hourMode="h24"
                holidays={cfg.features.holidays ? cfg.holidays : []}
                marks={cfg.marks ?? []}
                eventsByDate={eventsByDate}
                onSelect={() => undefined}
              />
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
