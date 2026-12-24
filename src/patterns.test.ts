import { describe, expect, it } from 'vitest'
import { calendar } from './config/load'
import { isWorkStartDate } from './engine/schedule'
import { easterSunday, euHolidays, ruHolidays, usHolidays } from './engine/holidayPacks'
import { holidayForYmd } from './engine/holidays'
import type { CalendarConfig } from './config/types'

function withPattern(patch: Partial<CalendarConfig['pattern']>): CalendarConfig {
  return { ...calendar, pattern: { ...calendar.pattern, ...patch } }
}

describe('roster patterns', () => {
  it('treats 5/2 as Monday–Friday, not a rotating cycle', () => {
    const cfg = withPattern({ type: '5/2', weekdays: [0, 1, 2, 3, 4], workDays: 5, offDays: 2 })
    expect(isWorkStartDate(cfg, '2026-12-21')).toBe(true)
    expect(isWorkStartDate(cfg, '2026-12-25')).toBe(true)
    expect(isWorkStartDate(cfg, '2026-12-26')).toBe(false)
    expect(isWorkStartDate(cfg, '2026-12-27')).toBe(false)
  })

  it('walks a 1/3 cycle from the anchor', () => {
    const cfg = withPattern({ type: '1/3', anchorDate: '2026-12-01', workDays: 1, offDays: 3 })
    expect(isWorkStartDate(cfg, '2026-12-01')).toBe(true)
    expect(isWorkStartDate(cfg, '2026-12-02')).toBe(false)
    expect(isWorkStartDate(cfg, '2026-12-05')).toBe(true)
  })

  it('uses explicit dates for an irregular roster', () => {
    const cfg = withPattern({
      type: 'dates',
      workDates: ['2026-12-02', '2026-12-10', '2026-12-11'],
    })
    expect(isWorkStartDate(cfg, '2026-12-02')).toBe(true)
    expect(isWorkStartDate(cfg, '2026-12-03')).toBe(false)
    expect(isWorkStartDate(cfg, '2026-12-10')).toBe(true)
  })
})

describe('holiday packs', () => {
  it('includes US Independence Day and EU Labour Day', () => {
    const us = usHolidays('2027-01-01', '2028-01-01')
    const eu = euHolidays('2027-01-01', '2028-01-01')
    expect(holidayForYmd('2027-07-04', us)?.id).toContain('us-independence')
    expect(holidayForYmd('2027-05-01', eu)?.id).toContain('eu-labour')
    expect(easterSunday(2027)).toBe('2027-03-28')
  })

  it('includes Russian Victory Day and Orthodox Christmas', () => {
    const ru = ruHolidays('2027-01-01', '2028-01-01')
    expect(holidayForYmd('2027-01-07', ru)?.id).toContain('ru-christmas')
    expect(holidayForYmd('2027-05-09', ru)?.id).toContain('ru-victory')
  })
})
