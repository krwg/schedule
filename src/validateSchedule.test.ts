import { describe, expect, it } from 'vitest'
import { calendar } from './config/load'
import { validateCalendar, validateSchedule } from './config/validate'
import type { CalendarConfig } from './config/types'
import { isWorkStartDate } from './engine/schedule'
import { addDays } from './engine/time'

const cfg = calendar

function firstDay(pred: (ymd: string) => boolean) {
  let cur = cfg.pattern.from
  while (cur < cfg.pattern.until) {
    if (pred(cur)) return cur
    cur = addDays(cur, 1)
  }
  throw new Error('no matching day in pattern window')
}

describe('validateCalendar', () => {
  it('accepts the published calendar.config.json', () => {
    expect(validateCalendar(cfg)).toEqual([])
  })

  it('rejects override on an off day', () => {
    const off = firstDay((ymd) => !isWorkStartDate(cfg, ymd))
    const bad: CalendarConfig = {
      ...cfg,
      timeOverrides: {
        ...cfg.timeOverrides,
        [off]: { start: '20:30', end: '08:30' },
      },
    }
    const issues = validateSchedule(bad)
    expect(issues.some((i) => i.path.includes(off) && i.message.includes('non-work-start'))).toBe(true)
  })

  it('rejects until before from', () => {
    const bad: CalendarConfig = {
      ...cfg,
      pattern: { ...cfg.pattern, from: '2027-01-01', until: '2026-01-01' },
    }
    expect(validateSchedule(bad).some((i) => i.path.includes('until') || i.path.includes('pattern'))).toBe(
      true,
    )
  })

  it('rejects malformed HH:mm', () => {
    const work = firstDay((ymd) => isWorkStartDate(cfg, ymd))
    const bad: CalendarConfig = {
      ...cfg,
      timeOverrides: { [work]: { start: '9:00', end: '09:00' } },
    }
    expect(validateSchedule(bad).some((i) => i.path.includes('start'))).toBe(true)
  })

  it('accepts a calendar without GitHub', () => {
    const noGithub: CalendarConfig = {
      ...cfg,
      profile: { ...cfg.profile },
    }
    delete noGithub.profile.github
    expect(validateCalendar(noGithub)).toEqual([])
  })

  it('rejects a duty outside the published window', () => {
    const bad: CalendarConfig = {
      ...cfg,
      duties: [{ date: '1999-01-01', start: '09:00', end: '18:00' }],
    }
    expect(validateSchedule(bad).some((i) => i.path.includes('duties'))).toBe(true)
  })

  it('rejects an event that points at a missing mark', () => {
    const bad: CalendarConfig = {
      ...cfg,
      marks: [{ id: 'event', color: '#c45c26', label: { en: 'Event', ru: 'Событие' } }],
      events: [{ date: cfg.pattern.from, mark: 'missing' }],
    }
    expect(validateCalendar(bad).some((i) => i.path.includes('events'))).toBe(true)
  })

  it('rejects a basePath without trailing slash', () => {
    const bad: CalendarConfig = {
      ...cfg,
      site: { ...cfg.site, basePath: '/when-i-work' },
    }
    expect(validateCalendar(bad).some((i) => i.path === 'site.basePath')).toBe(true)
  })
})
