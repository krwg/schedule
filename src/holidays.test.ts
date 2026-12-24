import { describe, expect, it } from 'vitest'
import { calendar } from './config/load'
import { holidayForYmd } from './engine/holidays'

function ymd(month: number, day: number, year = 2027) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

describe('micro-holidays', () => {
  it('looks up every holiday from the config registry', () => {
    for (const holiday of calendar.holidays) {
      const found = holidayForYmd(
        holiday.date ?? ymd(holiday.month ?? 1, holiday.day ?? 1),
        calendar.holidays,
      )
      expect(found?.id).toBe(holiday.id)
      expect(found?.mark).toBe(holiday.mark)
    }
  })

  it('leaves a day outside the registry unmarked', () => {
    const marked = new Set(calendar.holidays.map((h) => `${h.month}-${h.day}`))
    for (const probe of ['2027-01-02', '2027-06-15', '2027-03-08']) {
      const month = Number(probe.slice(5, 7))
      const day = Number(probe.slice(8, 10))
      if (!marked.has(`${month}-${day}`)) {
        expect(holidayForYmd(probe, calendar.holidays)).toBeNull()
      }
    }
  })
})
