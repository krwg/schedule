import type { HolidayEntry, HolidayPack } from '../config/types'
import { addDays, dowMon0, parseYmd, ymdFromUtcParts } from './time'

function ymd(year: number, month: number, day: number) {
  return ymdFromUtcParts(year, month, day)
}

function nthWeekday(year: number, month: number, weekdayMon0: number, n: number) {
  let day = 1
  let seen = 0
  while (day <= 31) {
    const stamp = ymd(year, month, day)
    const parsed = parseYmd(stamp)
    if (parsed.m !== month) break
    if (dowMon0(stamp) === weekdayMon0) {
      seen += 1
      if (seen === n) return stamp
    }
    day += 1
  }
  return ymd(year, month, 1)
}

function lastWeekday(year: number, month: number, weekdayMon0: number) {
  let day = 31
  while (day >= 1) {
    const stamp = ymd(year, month, day)
    if (parseYmd(stamp).m === month && dowMon0(stamp) === weekdayMon0) return stamp
    day -= 1
  }
  return ymd(year, month, 1)
}


export function easterSunday(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return ymd(year, month, day)
}

function yearsBetween(from: string, until: string) {
  const start = parseYmd(from).y
  const end = parseYmd(until).y
  const years: number[] = []
  for (let y = start; y <= end; y += 1) years.push(y)
  return years
}

function dated(
  id: string,
  date: string,
  mark: HolidayEntry['mark'],
  title: HolidayEntry['title'],
): HolidayEntry {
  return { id: `${id}-${date}`, date, mark, title }
}

export function usHolidays(from: string, until: string): HolidayEntry[] {
  const out: HolidayEntry[] = []
  for (const year of yearsBetween(from, until)) {
    out.push(
      dated('us-new-year', ymd(year, 1, 1), 'tree', { en: "New Year's Day", ru: 'Новый год' }),
      dated('us-mlk', nthWeekday(year, 1, 0, 3), 'spark', { en: 'Martin Luther King Jr. Day', ru: 'День Мартина Лютера Кинга' }),
      dated('us-presidents', nthWeekday(year, 2, 0, 3), 'spark', { en: "Presidents' Day", ru: 'День президентов' }),
      dated('us-memorial', lastWeekday(year, 5, 0), 'spark', { en: 'Memorial Day', ru: 'День памяти' }),
      dated('us-juneteenth', ymd(year, 6, 19), 'spark', { en: 'Juneteenth', ru: 'Джунтинт' }),
      dated('us-independence', ymd(year, 7, 4), 'tree', { en: 'Independence Day', ru: 'День независимости' }),
      dated('us-labor', nthWeekday(year, 9, 0, 1), 'spark', { en: 'Labor Day', ru: 'День труда' }),
      dated('us-columbus', nthWeekday(year, 10, 0, 2), 'spark', { en: 'Columbus Day', ru: 'День Колумба' }),
      dated('us-veterans', ymd(year, 11, 11), 'spark', { en: 'Veterans Day', ru: 'День ветеранов' }),
      dated('us-thanksgiving', nthWeekday(year, 11, 3, 4), 'tree', { en: 'Thanksgiving', ru: 'День благодарения' }),
      dated('us-christmas', ymd(year, 12, 25), 'tree', { en: 'Christmas', ru: 'Рождество' }),
    )
  }
  return out.filter((h) => h.date && h.date >= from && h.date < until)
}

export function euHolidays(from: string, until: string): HolidayEntry[] {
  const out: HolidayEntry[] = []
  for (const year of yearsBetween(from, until)) {
    const easter = easterSunday(year)
    out.push(
      dated('eu-new-year', ymd(year, 1, 1), 'tree', { en: "New Year's Day", ru: 'Новый год' }),
      dated('eu-good-friday', addDays(easter, -2), 'spark', { en: 'Good Friday', ru: 'Страстная пятница' }),
      dated('eu-easter', easter, 'tree', { en: 'Easter Sunday', ru: 'Пасха' }),
      dated('eu-easter-monday', addDays(easter, 1), 'spark', { en: 'Easter Monday', ru: 'Пасхальный понедельник' }),
      dated('eu-labour', ymd(year, 5, 1), 'spark', { en: 'Labour Day', ru: 'День труда' }),
      dated('eu-christmas', ymd(year, 12, 25), 'tree', { en: 'Christmas', ru: 'Рождество' }),
      dated('eu-boxing', ymd(year, 12, 26), 'spark', { en: "St Stephen's Day", ru: 'Второй день Рождества' }),
      dated('eu-nye', ymd(year, 12, 31), 'spark', { en: "New Year's Eve", ru: 'Канун Нового года' }),
    )
  }
  return out.filter((h) => h.date && h.date >= from && h.date < until)
}

export function ruHolidays(from: string, until: string): HolidayEntry[] {
  const out: HolidayEntry[] = []
  for (const year of yearsBetween(from, until)) {
    out.push(
      dated('ru-new-year', ymd(year, 1, 1), 'tree', { en: "New Year's Day", ru: 'Новый год' }),
      dated('ru-new-year-2', ymd(year, 1, 2), 'spark', { en: 'New Year holidays', ru: 'Новогодние каникулы' }),
      dated('ru-new-year-3', ymd(year, 1, 3), 'spark', { en: 'New Year holidays', ru: 'Новогодние каникулы' }),
      dated('ru-new-year-4', ymd(year, 1, 4), 'spark', { en: 'New Year holidays', ru: 'Новогодние каникулы' }),
      dated('ru-new-year-5', ymd(year, 1, 5), 'spark', { en: 'New Year holidays', ru: 'Новогодние каникулы' }),
      dated('ru-new-year-6', ymd(year, 1, 6), 'spark', { en: 'New Year holidays', ru: 'Новогодние каникулы' }),
      dated('ru-christmas', ymd(year, 1, 7), 'tree', { en: 'Orthodox Christmas', ru: 'Рождество Христово' }),
      dated('ru-new-year-8', ymd(year, 1, 8), 'spark', { en: 'New Year holidays', ru: 'Новогодние каникулы' }),
      dated('ru-defender', ymd(year, 2, 23), 'spark', { en: 'Defender of the Fatherland Day', ru: 'День защитника Отечества' }),
      dated('ru-women', ymd(year, 3, 8), 'spark', { en: "International Women's Day", ru: 'Международный женский день' }),
      dated('ru-labour', ymd(year, 5, 1), 'spark', { en: 'Spring and Labour Day', ru: 'Праздник Весны и Труда' }),
      dated('ru-victory', ymd(year, 5, 9), 'tree', { en: 'Victory Day', ru: 'День Победы' }),
      dated('ru-russia', ymd(year, 6, 12), 'spark', { en: 'Russia Day', ru: 'День России' }),
      dated('ru-unity', ymd(year, 11, 4), 'spark', { en: 'Unity Day', ru: 'День народного единства' }),
    )
  }
  return out.filter((h) => h.date && h.date >= from && h.date < until)
}

export function resolveHolidays(
  pack: HolidayPack | undefined,
  custom: readonly HolidayEntry[],
  from: string,
  until: string,
): HolidayEntry[] {
  if (pack === 'none') return []
  if (pack === 'us') return [...usHolidays(from, until), ...custom]
  if (pack === 'eu') return [...euHolidays(from, until), ...custom]
  if (pack === 'ru') return [...ruHolidays(from, until), ...custom]
  return [...custom]
}
