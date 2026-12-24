import example from '../../calendar.config.example.json'
import type { AbsenceEntry, AbsenceKind, CalendarConfig, DutyEntry, EventEntry, HolidayPack, Lang, ProfileLink, ThemeMode } from '@calendar/config/types'
import { applyPagesTarget, pagesFromRepoUrl } from '@calendar/config/pages'
import { PATTERN_TEMPLATES, applyTemplate, type PatternTemplate } from '@calendar/engine/patterns'

export function cloneConfig(value: CalendarConfig): CalendarConfig {
  return JSON.parse(JSON.stringify(value)) as CalendarConfig
}

export function todayYmd() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function addYears(ymd: string, years: number) {
  const [y, m, d] = ymd.split('-').map(Number)
  return `${(y ?? 2026) + years}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function gmtOffset(tz: string) {
  try {
    const raw =
      new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
        .formatToParts(new Date())
        .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT'
    const off = raw.replace('UTC', 'GMT')
    if (off === 'GMT' || off === 'GMT+0' || off === 'GMT-0' || off === 'GMT+00:00' || off === 'GMT-00:00') {
      return 'GMT+0'
    }
    const match = off.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/)
    if (!match) return off.startsWith('GMT') ? off : `GMT${off}`
    const hours = String(Number(match[2]))
    const mins = match[3] && match[3] !== '00' ? `:${match[3]}` : ''
    return `GMT${match[1]}${hours}${mins}`
  } catch {
    return 'GMT+0'
  }
}

export function timezoneLabel(tz: string) {
  return `${gmtOffset(tz)} · ${tz}`
}

export function gmtMinutes(tz: string) {
  const label = gmtOffset(tz)
  const match = label.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/)
  if (!match) return 0
  const sign = match[1] === '-' ? -1 : 1
  return sign * (Number(match[2]) * 60 + Number(match[3] ?? 0))
}

export const ZONES =
  typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/Moscow', 'UTC']

export function sortedZones() {
  return [...ZONES].sort((a, b) => gmtMinutes(a) - gmtMinutes(b) || a.localeCompare(b))
}

export const HOLIDAY_OPTIONS: { id: HolidayPack; title: string; hint: string }[] = [
  { id: 'ru', title: 'Российские', hint: 'Новый год, 23 февраля, 8 марта, 9 мая и другие' },
  { id: 'eu', title: 'Европейские', hint: 'Пасха, 1 мая, Рождество' },
  { id: 'us', title: 'Американские', hint: 'День независимости, День благодарения' },
  { id: 'custom', title: 'Только свои даты', hint: 'Праздники из конфига, без готового набора' },
  { id: 'none', title: 'Не показывать', hint: 'Календарь без праздничных отметок' },
]

export const THEME_OPTIONS: { id: ThemeMode; title: string; hint: string }[] = [
  { id: 'auto', title: 'Авто', hint: 'Как в системе' },
  { id: 'light', title: 'Светлая', hint: 'Белый фон' },
  { id: 'dark', title: 'Тёмная', hint: 'Тёмный фон' },
]

export function slugFromName(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return slug || 'calendar'
}

export function blankConfig(): CalendarConfig {
  const cfg = cloneConfig(example as CalendarConfig)
  const from = todayYmd().slice(0, 8) + '01'
  cfg.meta.demo = false
  cfg.profile.name = ''
  cfg.profile.headline = { ru: 'Личное расписание', en: 'Personal schedule' }
  cfg.pattern.from = from
  cfg.pattern.until = addYears(from, 2)
  cfg.pattern.anchorDate = from
  cfg.duties = []
  cfg.events = []
  cfg.absences = []
  cfg.marks = [
    { id: 'event', color: '#c45c26', label: { ru: 'Событие', en: 'Event' } },
    { id: 'personal', color: '#3b6ea5', label: { ru: 'Личное', en: 'Personal' } },
  ]
  cfg.settings.languages = ['ru', 'en']
  cfg.settings.themes = ['auto', 'light', 'dark']
  cfg.settings.holidayPack = 'ru'
  applyHiddenPages(cfg, '', cfg.profile.name || 'calendar')
  return cfg
}

export function applyHiddenPages(cfg: CalendarConfig, repoOrLink: string, name: string) {
  const pages = pagesFromRepoUrl(repoOrLink)
  if (pages) {
    applyPagesTarget(cfg, pages, true)
    return cfg
  }
  const slug = slugFromName(name || 'calendar')
  cfg.site.basePath = `/${slug}/`
  cfg.site.siteUrl = `https://example.github.io/${slug}/`
  cfg.site.storagePrefix = slug
  cfg.site.uidHost = slug
  cfg.site.icsFileName = `${slug}.ics`
  cfg.site.prodId = `-//${slug}//EN`
  if (repoOrLink.trim()) cfg.site.repoUrl = repoOrLink.trim()
  else delete cfg.site.repoUrl
  return cfg
}

export function applySiteTitle(cfg: CalendarConfig, title: string) {
  cfg.site.title = title
  cfg.site.shortName = title.slice(0, 12) || 'Расписание'
  cfg.site.description = title
  cfg.profile.headline = title
}

export function templateById(id: string): PatternTemplate {
  return PATTERN_TEMPLATES.find((t) => t.id === id) ?? PATTERN_TEMPLATES[1]!
}

export function applyTemplateId(cfg: CalendarConfig, id: string) {
  cfg.pattern = applyTemplate(cfg.pattern, templateById(id))
  if (cfg.pattern.type === 'dates' && !cfg.pattern.workDates?.length) {
    cfg.pattern.workDates = [cfg.pattern.anchorDate]
  }
}

export type WizardDraft = {
  folder: string
  name: string
  photoPath: string
  github: string
  linkUrl: string
  linkLabel: string
  timezone: string
  templateId: string
  start: string
  end: string
  anchorDate: string
  weekdays: number[]
  workDates: string
  holidayPack: HolidayPack
  languages: Lang[]
  themes: ThemeMode[]
  title: string
}

export function draftFromBlank(): WizardDraft {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow'
  return {
    folder: '',
    name: '',
    photoPath: '',
    github: '',
    linkUrl: '',
    linkLabel: '',
    timezone: tz,
    templateId: '5/2',
    start: '09:00',
    end: '18:00',
    anchorDate: todayYmd(),
    weekdays: [0, 1, 2, 3, 4],
    workDates: todayYmd(),
    holidayPack: 'ru',
    languages: ['ru', 'en'],
    themes: ['auto', 'light', 'dark'],
    title: 'Личное расписание',
  }
}

export function configFromDraft(draft: WizardDraft): CalendarConfig {
  const cfg = blankConfig()
  cfg.profile.name = draft.name.trim() || 'Имя'
  cfg.profile.timezone = draft.timezone
  cfg.profile.timezoneLabel = timezoneLabel(draft.timezone)
  applyTemplateId(cfg, draft.templateId)
  cfg.pattern.start = draft.start
  cfg.pattern.end = draft.end
  cfg.pattern.anchorDate = draft.anchorDate
  cfg.pattern.weekdays = draft.weekdays
  cfg.pattern.workDates = draft.workDates
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  cfg.settings.holidayPack = draft.holidayPack
  cfg.settings.languages = draft.languages.length ? draft.languages : ['ru']
  cfg.settings.themes = draft.themes.length ? draft.themes : ['auto']
  cfg.features.holidays = draft.holidayPack !== 'none'
  applySiteTitle(cfg, draft.title.trim() || 'Личное расписание')
  applyHiddenPages(cfg, draft.github, cfg.profile.name)
  const githubLogin = pagesFromRepoUrl(draft.github)?.github
  if (githubLogin) cfg.profile.github = githubLogin
  else if (draft.github && !draft.github.includes('/') && !draft.github.includes('.')) {
    cfg.profile.github = draft.github.trim()
  } else {
    delete cfg.profile.github
  }
  const links: ProfileLink[] = []
  if (draft.linkUrl.trim()) {
    links.push({
      id: 'link',
      url: draft.linkUrl.trim(),
      label: draft.linkLabel.trim() || 'Ссылка',
    })
  }
  cfg.profile.links = links
  if (draft.photoPath) cfg.profile.avatarUrl = 'avatar.jpg'
  return cfg
}

export function publishReadme(cfg: CalendarConfig) {
  return `# ${cfg.site.title}

Расписание создано через schedule: https://github.com/krwg/schedule

Сайт: ${cfg.site.siteUrl}
Репозиторий: ${cfg.site.repoUrl ?? ''}
`
}

export function nextLangs(current: Lang[], lang: Lang, on: boolean): Lang[] {
  if (on) return current.includes(lang) ? current : [...current, lang]
  const next = current.filter((item) => item !== lang)
  return next.length ? next : current
}

export function addDuty(duties: DutyEntry[] | undefined, date: string, start: string, end: string): DutyEntry[] {
  const next = (duties ?? []).filter((d) => d.date !== date)
  next.push({ date, start, end })
  return next.sort((a, b) => a.date.localeCompare(b.date))
}

export function addEvent(events: EventEntry[] | undefined, date: string, mark: string, title: string): EventEntry[] {
  return [...(events ?? []), { date, mark, title }]
}

export function addAbsence(absences: AbsenceEntry[] | undefined, date: string, kind: AbsenceKind): AbsenceEntry[] {
  const next = (absences ?? []).filter((item) => item.date !== date)
  next.push({ date, kind })
  return next.sort((a, b) => a.date.localeCompare(b.date))
}
