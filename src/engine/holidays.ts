import type { HolidayEntry, HolidayMarkId, Lang } from '../config/types'
import { localizedText } from './events'

export type { HolidayEntry as MicroHoliday, HolidayMarkId }



export const MICRO_HOLIDAYS: readonly HolidayEntry[] = [
  {
    id: 'new-year',
    month: 1,
    day: 1,
    mark: 'tree',
    title: { en: 'New Year', ru: 'Новый год' },
  },
  {
    id: 'nye',
    month: 12,
    day: 31,
    mark: 'spark',
    title: { en: "New Year's Eve", ru: 'Канун Нового года' },
  },
]

export function holidayForYmd(
  ymd: string,
  registry: readonly HolidayEntry[] = MICRO_HOLIDAYS,
): HolidayEntry | null {
  const dated = registry.find((h) => h.date === ymd)
  if (dated) return dated
  const m = Number(ymd.slice(5, 7))
  const d = Number(ymd.slice(8, 10))
  return registry.find((h) => !h.date && h.month === m && h.day === d) ?? null
}

export function holidayTitle(h: HolidayEntry, lang: Lang) {
  return localizedText(h.title, lang, h.id)
}
