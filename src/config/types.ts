import type { Lang } from './langs'

export type { Lang }
export type ThemeMode = 'auto' | 'light' | 'dark'
export type SeasonMode = 'auto' | 'winter' | 'off'
export type ActiveSeason = 'winter'
export type HourMode = 'auto' | 'h12' | 'h24'
export type ViewMode = 'month' | 'week' | 'day'
export type HolidayMarkId = 'tree' | 'spark'
export type ShiftKind = 'shift' | 'duty'
export type HolidayPack = 'custom' | 'none' | 'us' | 'eu' | 'ru'
export type PatternKind = 'cycle' | 'weekdays' | 'dates'
export type LocalizedText = string | Partial<Record<Lang, string>>

export type HolidayEntry = {
  id: string
  month?: number
  day?: number
  
  date?: string
  mark: HolidayMarkId
  title: LocalizedText
}

export type SiteConfig = {
  title: string
  shortName: string
  description: string
  
  basePath: string
  siteUrl: string
  repoUrl?: string
  storagePrefix: string
  icsFileName: string
  prodId: string
  uidHost: string
  themeColor: string
  ogImage: string
}

export type FeatureFlags = {
  seasons: boolean
  holidays: boolean
  pwa: boolean
  ics: boolean
}

export type ProfileLink = {
  id: string
  url: string
  label: string
}

export type PatternConfig = {
  type: string
  anchorDate: string
  workDays: number
  offDays: number
  start: string
  end: string
  from: string
  until: string
  note?: string
  
  weekdays?: number[]
  
  workDates?: string[]
}


export type ScheduleFile = {
  meta: { version: number; demo: boolean }
  profile: {
    name: string
    
    github?: string
    
    avatarUrl?: string
    headline: LocalizedText
    timezone: string
    timezoneLabel: string
    links?: ProfileLink[]
  }
  pattern: PatternConfig
  
  timeOverrides?: Record<string, { start: string; end: string }>
  
  duties?: DutyEntry[]
  
  absences?: AbsenceEntry[]
  
  marks?: MarkDef[]
  
  events?: EventEntry[]
  settings: {
    weekStartsOn: 0 | 1
    languages?: Lang[]
    themes?: ThemeMode[]
    holidayPack?: HolidayPack
  }
}

export type DutyEntry = {
  date: string
  start: string
  end: string
}

export type AbsenceKind = 'sick' | 'vacation'

export type AbsenceEntry = {
  date: string
  kind: AbsenceKind
}

export type MarkDef = {
  id: string
  color: string
  label: LocalizedText
}

export type EventEntry = {
  date: string
  mark: string
  title?: LocalizedText
  start?: string
  end?: string
}


export type CalendarConfig = ScheduleFile & {
  site: SiteConfig
  features: FeatureFlags
  holidays: HolidayEntry[]
}

export type Shift = {
  date: string
  start: string
  end: string
  startMs: number
  endMs: number
  kind: ShiftKind
  
  overnight: boolean
}

export type StatusSnapshot = {
  state: 'on' | 'off'
  titleKey: 'working' | 'onDuty' | 'notWorking'
  kind: ShiftKind | null
  remainMs: number
  
  progress: number | null
  hint: string
}
