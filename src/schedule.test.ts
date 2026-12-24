import { describe, expect, it } from 'vitest'
import { calendar } from './config/load'
import { activeShift, buildDuties, buildShifts, buildStatusIntervals, effectiveUntil, isOvernightTimes, isWorkStartDate, nextShift, shiftsToIcs, spillFromPrev } from './engine/schedule'
import { addDays, zonedDateTimeToUtc } from './engine/time'

const cfg = calendar

function firstWorkStart(from = cfg.pattern.from) {
  let cur = from
  while (cur < cfg.pattern.until) {
    if (isWorkStartDate(cfg, cur)) return cur
    cur = addDays(cur, 1)
  }
  throw new Error('no work-start day in pattern window')
}

function addHour(hm: string) {
  const [h, m] = hm.split(':').map(Number)
  const total = ((h! * 60 + m! + 60) % (24 * 60) + 24 * 60) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

describe('cycle pattern', () => {
  it('treats the anchor as a work start and walks the cycle both ways', () => {
    const anchor = cfg.pattern.anchorDate
    expect(isWorkStartDate(cfg, anchor)).toBe(true)
    for (let i = 1; i < cfg.pattern.workDays; i += 1) {
      expect(isWorkStartDate(cfg, addDays(anchor, i))).toBe(true)
    }
    expect(isWorkStartDate(cfg, addDays(anchor, cfg.pattern.workDays))).toBe(false)
    expect(isWorkStartDate(cfg, addDays(anchor, -1))).toBe(false)
  })
})

describe('effectiveUntil', () => {
  it('extends at least 12 months past the given now', () => {
    const until = effectiveUntil(cfg, Date.UTC(2026, 10, 29))
    expect(until >= '2027-11-29').toBe(true)
  })
})

describe('overnight and consecutive starts', () => {
  it('keeps a start day and the following morning on the same shift when work days are consecutive', () => {
    const start = firstWorkStart()
    const shifts = buildShifts(cfg)
    const starts = new Map(shifts.map((s) => [s.date, s]))
    expect(starts.has(start)).toBe(true)
    if (cfg.pattern.workDays > 1) {
      expect(starts.has(addDays(start, 1))).toBe(true)
    }
  })
})

describe('overnight active shift', () => {
  it('keeps an overnight shift active after midnight and clears it after end', () => {
    const shifts = buildShifts(cfg)
    const shift = shifts.find((s) => s.end < s.start) ?? shifts[0]
    expect(shift).toBeTruthy()
    if (!shift) return

    if (shift.end < shift.start) {
      const duringTail = zonedDateTimeToUtc(addDays(shift.date, 1), '00:30', cfg.profile.timezone)
      if ('00:30' < shift.end) {
        const current = activeShift(shifts, duringTail)
        expect(current?.date).toBe(shift.date)
        expect(current?.start).toBe(shift.start)
        expect(current?.end).toBe(shift.end)
      }
    }

    const afterEnd = zonedDateTimeToUtc(
      shift.end < shift.start ? addDays(shift.date, 1) : shift.date,
      addHour(shift.end),
      cfg.profile.timezone,
    )
    const still = activeShift(shifts, afterEnd)
    expect(still?.date === shift.date).toBe(false)
  })
})

describe('shiftsToIcs', () => {
  it('emits subscription hints from the live config', () => {
    const shifts = buildShifts(cfg)
    const ics = shiftsToIcs(shifts, {
      name: cfg.profile.name,
      tzid: cfg.profile.timezone,
      calName: cfg.site.title,
      prodId: cfg.site.prodId,
      uidHost: cfg.site.uidHost,
      stampMs: Date.UTC(2026, 10, 29, 12, 0, 0),
      refreshHours: 6,
    })
    const first = shifts[0]
    expect(ics).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT6H')
    expect(ics).toContain(`X-WR-CALNAME:${cfg.site.title}`)
    if (first) expect(ics).toContain(`UID:${first.date}@${cfg.site.uidHost}`)
    for (const [ymd, times] of Object.entries(cfg.timeOverrides ?? {})) {
      expect(ics).toContain(`UID:${ymd}@${cfg.site.uidHost}`)
      expect(ics).toContain(`${times.start}–${times.end}`)
    }
  })
})

describe('timeOverrides', () => {
  it('applies every override from the config', () => {
    const byDate = new Map(buildShifts(cfg).map((s) => [s.date, s]))
    for (const [ymd, times] of Object.entries(cfg.timeOverrides ?? {})) {
      expect(byDate.get(ymd)).toMatchObject(times)
    }
  })
})

describe('daytime and duties', () => {
  it('ends a daytime interval on the same calendar day and does not spill', () => {
    const dayCfg = {
      ...cfg,
      pattern: { ...cfg.pattern, start: '09:00', end: '18:00' },
      timeOverrides: {},
    }
    const [shift] = buildShifts(dayCfg)
    expect(shift).toBeTruthy()
    expect(isOvernightTimes('09:00', '18:00')).toBe(false)
    expect(shift?.overnight).toBe(false)
    expect(spillFromPrev(shift)).toBe(false)
    const endDay = shift!.date
    expect(new Date(shift!.endMs).toISOString() > new Date(shift!.startMs).toISOString()).toBe(true)
    expect(shift!.endMs).toBe(zonedDateTimeToUtc(endDay, '18:00', cfg.profile.timezone))
  })

  it('keeps overnight intervals on the next morning', () => {
    expect(isOvernightTimes('21:00', '09:00')).toBe(true)
    const overnight = buildShifts(cfg).find((s) => s.overnight)
    expect(overnight).toBeTruthy()
    expect(spillFromPrev(overnight)).toBe(true)
  })

  it('builds explicit duties independently of the cycle', () => {
    const dutyCfg = {
      ...cfg,
      duties: [{ date: cfg.pattern.from, start: '10:00', end: '16:00' }],
    }
    const duties = buildDuties(dutyCfg)
    expect(duties).toHaveLength(1)
    expect(duties[0]).toMatchObject({ date: cfg.pattern.from, start: '10:00', end: '16:00', kind: 'duty', overnight: false })
  })
})

describe('personal calendar lock', () => {
  it('keeps the published krwg overnight dates when that config is loaded', () => {
    if (cfg.profile.github !== 'krwg') return
    expect(isWorkStartDate(cfg, '2026-12-01')).toBe(true)
    expect(isWorkStartDate(cfg, '2026-12-02')).toBe(true)
    expect(isWorkStartDate(cfg, '2026-12-03')).toBe(false)
    const byDate = new Map(buildShifts(cfg).map((s) => [s.date, s]))
    expect(byDate.get('2027-11-30')).toMatchObject({ start: '19:30', end: '07:30' })
    expect(byDate.get('2027-12-04')).toMatchObject({ start: '20:30', end: '08:30' })
    expect(cfg.duties ?? []).toEqual([{ date: '2027-01-02', start: '13:00', end: '17:00' }])
    expect(cfg.site.title).toBe('When I work')
    expect(cfg.site.basePath).toBe('/schedule/')
    expect(cfg.site.storagePrefix).toBe('kogda')
    expect(cfg.site.uidHost).toBe('when-i-work')
  })
})

describe('absence days', () => {
  it('skips sick leave and vacation when choosing the next shift for the countdown', () => {
    const start = firstWorkStart()
    let nextStart = addDays(start, 1)
    while (nextStart < cfg.pattern.until && !isWorkStartDate(cfg, nextStart)) nextStart = addDays(nextStart, 1)
    const sample = {
      ...cfg,
      absences: [{ date: start, kind: 'sick' as const }],
    }
    const before = zonedDateTimeToUtc(start, '12:00', cfg.profile.timezone) - 24 * 60 * 60 * 1000
    const skipped = nextShift(buildStatusIntervals(sample, before), before)
    expect(skipped?.date).not.toBe(start)
    expect(buildStatusIntervals(sample, before).some((item) => item.date === start)).toBe(false)
    expect(skipped?.date).toBe(nextStart)
  })
})
