import type { PatternConfig, PatternKind, ScheduleFile } from '../config/types'
import { daysBetween, dowMon0 } from './time'

export type PatternTemplate = {
  id: string
  kind: PatternKind
  workDays: number
  offDays: number
  weekdays?: number[]
  start: string
  end: string
  label: { ru: string; en: string }
  hint: { ru: string; en: string }
}


export const PATTERN_TEMPLATES: PatternTemplate[] = [
  {
    id: '2/2-night',
    kind: 'cycle',
    workDays: 2,
    offDays: 2,
    start: '21:00',
    end: '09:00',
    label: { ru: '2/2 ночь', en: '2/2 nights' },
    hint: {
      ru: 'Два рабочих дня, два выходных. Как в личном календаре автора: ночная смена 21:00–09:00.',
      en: 'Two on, two off. Same shape as the author calendar: overnight 21:00–09:00.',
    },
  },
  {
    id: '2/2',
    kind: 'cycle',
    workDays: 2,
    offDays: 2,
    start: '08:00',
    end: '20:00',
    label: { ru: '2/2 день', en: '2/2 days' },
    hint: { ru: 'Два через два, дневные смены.', en: 'Two on, two off, daytime.' },
  },
  {
    id: '5/2',
    kind: 'weekdays',
    workDays: 5,
    offDays: 2,
    weekdays: [0, 1, 2, 3, 4],
    start: '09:00',
    end: '18:00',
    label: { ru: '5/2 пятидневка', en: '5/2 weekdays' },
    hint: { ru: 'Понедельник–пятница, выходные суббота и воскресенье.', en: 'Monday–Friday, weekend off.' },
  },
  {
    id: '6/1',
    kind: 'weekdays',
    workDays: 6,
    offDays: 1,
    weekdays: [0, 1, 2, 3, 4, 5],
    start: '09:00',
    end: '18:00',
    label: { ru: '6/1 шестидневка', en: '6/1 six-day week' },
    hint: { ru: 'Понедельник–суббота, воскресенье выходной.', en: 'Monday–Saturday, Sunday off.' },
  },
  {
    id: '1/1',
    kind: 'cycle',
    workDays: 1,
    offDays: 1,
    start: '08:00',
    end: '20:00',
    label: { ru: '1/1 сутки через сутки', en: '1/1 every other day' },
    hint: { ru: 'День работы, день отдыха.', en: 'One on, one off.' },
  },
  {
    id: '1/2',
    kind: 'cycle',
    workDays: 1,
    offDays: 2,
    start: '08:00',
    end: '08:00',
    label: { ru: '1/2 сутки через двое', en: '1/2 24h every third day' },
    hint: { ru: 'Сутки и двое выходных.', en: '24 hours on, two days off.' },
  },
  {
    id: '1/3',
    kind: 'cycle',
    workDays: 1,
    offDays: 3,
    start: '08:00',
    end: '08:00',
    label: { ru: '1/3 сутки через трое', en: '1/3 24h every fourth day' },
    hint: { ru: 'Сутки и трое выходных.', en: '24 hours on, three days off.' },
  },
  {
    id: '2/1',
    kind: 'cycle',
    workDays: 2,
    offDays: 1,
    start: '08:00',
    end: '20:00',
    label: { ru: '2/1', en: '2/1' },
    hint: { ru: 'Два рабочих, один выходной.', en: 'Two on, one off.' },
  },
  {
    id: '3/3',
    kind: 'cycle',
    workDays: 3,
    offDays: 3,
    start: '08:00',
    end: '20:00',
    label: { ru: '3/3', en: '3/3' },
    hint: { ru: 'Три через три.', en: 'Three on, three off.' },
  },
  {
    id: '4/2',
    kind: 'cycle',
    workDays: 4,
    offDays: 2,
    start: '08:00',
    end: '20:00',
    label: { ru: '4/2', en: '4/2' },
    hint: { ru: 'Четыре рабочих, два выходных.', en: 'Four on, two off.' },
  },
  {
    id: '4/3',
    kind: 'cycle',
    workDays: 4,
    offDays: 3,
    start: '08:00',
    end: '20:00',
    label: { ru: '4/3', en: '4/3' },
    hint: { ru: 'Четыре рабочих, три выходных.', en: 'Four on, three off.' },
  },
  {
    id: '7/7',
    kind: 'cycle',
    workDays: 7,
    offDays: 7,
    start: '08:00',
    end: '20:00',
    label: { ru: '7/7 вахта', en: '7/7 rotation' },
    hint: { ru: 'Неделя работы, неделя дома.', en: 'A week on, a week off.' },
  },
  {
    id: '14/14',
    kind: 'cycle',
    workDays: 14,
    offDays: 14,
    start: '08:00',
    end: '20:00',
    label: { ru: '14/14 вахта', en: '14/14 rotation' },
    hint: { ru: 'Две недели работы, две недели отдыха.', en: 'Two weeks on, two weeks off.' },
  },
  {
    id: '15/15',
    kind: 'cycle',
    workDays: 15,
    offDays: 15,
    start: '08:00',
    end: '20:00',
    label: { ru: '15/15 вахта', en: '15/15 rotation' },
    hint: { ru: 'Пятнадцать дней работы и отдыха.', en: 'Fifteen on, fifteen off.' },
  },
  {
    id: 'cycle',
    kind: 'cycle',
    workDays: 2,
    offDays: 2,
    start: '09:00',
    end: '18:00',
    label: { ru: 'Свой цикл', en: 'Custom cycle' },
    hint: { ru: 'Сами задайте число рабочих и выходных дней.', en: 'Set your own on/off lengths.' },
  },
  {
    id: 'weekdays',
    kind: 'weekdays',
    workDays: 5,
    offDays: 2,
    weekdays: [0, 1, 2, 3, 4],
    start: '09:00',
    end: '18:00',
    label: { ru: 'По дням недели', en: 'By weekdays' },
    hint: { ru: 'Отметьте, в какие дни недели вы работаете.', en: 'Pick the weekdays you work.' },
  },
  {
    id: 'dates',
    kind: 'dates',
    workDays: 1,
    offDays: 1,
    start: '09:00',
    end: '18:00',
    label: { ru: 'Плавающий график', en: 'Irregular dates' },
    hint: {
      ru: 'Не постоянный смежный график: рабочие дни задаются списком дат.',
      en: 'Irregular roster: work days are an explicit date list.',
    },
  },
]

const WEEKDAY_TYPES = new Set(['5/2', '6/1', 'weekdays'])
const DATE_TYPES = new Set(['dates'])

export function patternKind(pattern: PatternConfig): PatternKind {
  if (DATE_TYPES.has(pattern.type)) return 'dates'
  if (WEEKDAY_TYPES.has(pattern.type)) return 'weekdays'
  return 'cycle'
}

export function defaultWeekdays(pattern: PatternConfig): number[] {
  if (pattern.weekdays?.length) return pattern.weekdays
  if (pattern.type === '6/1') return [0, 1, 2, 3, 4, 5]
  return [0, 1, 2, 3, 4]
}

export function isWorkStartDate(cfg: ScheduleFile, ymd: string) {
  const p = cfg.pattern
  const kind = patternKind(p)
  if (kind === 'dates') {
    return (p.workDates ?? []).includes(ymd)
  }
  if (kind === 'weekdays') {
    return defaultWeekdays(p).includes(dowMon0(ymd))
  }
  const cycle = p.workDays + p.offDays
  if (cycle < 1) return false
  const idx = daysBetween(p.anchorDate, ymd)
  const phase = ((idx % cycle) + cycle) % cycle
  return phase < p.workDays
}

export function applyTemplate(pattern: PatternConfig, template: PatternTemplate): PatternConfig {
  return {
    ...pattern,
    type: template.id === '2/2-night' ? '2/2' : template.id,
    workDays: template.workDays,
    offDays: template.offDays,
    start: template.start,
    end: template.end,
    weekdays: template.weekdays ? [...template.weekdays] : undefined,
    workDates: template.kind === 'dates' ? pattern.workDates ?? [] : undefined,
  }
}
