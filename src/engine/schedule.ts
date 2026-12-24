import type { DutyEntry, ScheduleFile, Shift, ShiftKind, StatusSnapshot } from '../config/types'
import { isWorkStartDate } from './patterns'
import { addDays, formatMs, parseYmd, wallDate, ymdFromUtcParts, zonedDateTimeToUtc } from './time'

export { isWorkStartDate }


export function effectiveUntil(cfg: ScheduleFile, nowMs = Date.now()) {
  const tz = cfg.profile.timezone
  const today = wallDate(nowMs, tz)
  const { y, m, d } = parseYmd(today)
  const horizon = new Date(Date.UTC(y, m - 1 + 12, d))
  const auto = ymdFromUtcParts(horizon.getUTCFullYear(), horizon.getUTCMonth() + 1, horizon.getUTCDate())
  return auto > cfg.pattern.until ? auto : cfg.pattern.until
}

export function shiftTimesForDate(cfg: ScheduleFile, ymd: string) {
  const o = cfg.timeOverrides?.[ymd]
  return {
    start: o?.start ?? cfg.pattern.start,
    end: o?.end ?? cfg.pattern.end,
  }
}


export function isOvernightTimes(start: string, end: string) {
  return end <= start
}

export function intervalEndDate(date: string, start: string, end: string) {
  return isOvernightTimes(start, end) ? addDays(date, 1) : date
}

function makeInterval(
  date: string,
  start: string,
  end: string,
  tz: string,
  kind: ShiftKind,
): Shift {
  const overnight = isOvernightTimes(start, end)
  return {
    date,
    start,
    end,
    startMs: zonedDateTimeToUtc(date, start, tz),
    endMs: zonedDateTimeToUtc(intervalEndDate(date, start, end), end, tz),
    kind,
    overnight,
  }
}

export function buildShifts(cfg: ScheduleFile, nowMs = Date.now()): Shift[] {
  const p = cfg.pattern
  const tz = cfg.profile.timezone
  const until = effectiveUntil(cfg, nowMs)
  const out: Shift[] = []
  let cur = p.from
  while (cur < until) {
    if (isWorkStartDate(cfg, cur)) {
      const { start, end } = shiftTimesForDate(cfg, cur)
      out.push(makeInterval(cur, start, end, tz, 'shift'))
    }
    cur = addDays(cur, 1)
  }
  return out.sort((a, b) => a.startMs - b.startMs)
}

export function buildDuties(cfg: ScheduleFile, nowMs = Date.now()): Shift[] {
  const tz = cfg.profile.timezone
  const until = effectiveUntil(cfg, nowMs)
  return (cfg.duties ?? [])
    .filter((d: DutyEntry) => d.date >= cfg.pattern.from && d.date < until)
    .map((d) => makeInterval(d.date, d.start, d.end, tz, 'duty'))
    .sort((a, b) => a.startMs - b.startMs)
}

export function buildBusyIntervals(cfg: ScheduleFile, nowMs = Date.now()): Shift[] {
  return [...buildShifts(cfg, nowMs), ...buildDuties(cfg, nowMs)].sort((a, b) => a.startMs - b.startMs)
}

export function buildStatusIntervals(cfg: ScheduleFile, nowMs = Date.now()): Shift[] {
  const absent = new Set((cfg.absences ?? []).map((item) => item.date))
  return buildBusyIntervals(cfg, nowMs).filter((item) => !absent.has(item.date))
}


export function spillFromPrev(prev: Shift | undefined) {
  return Boolean(prev?.overnight)
}

export function indexStarts(shifts: Shift[]) {
  return new Map(shifts.map((s) => [s.date, s]))
}

export function activeShift(shifts: Shift[], nowMs: number) {
  const hits = shifts.filter((s) => nowMs >= s.startMs && nowMs < s.endMs)
  return hits.find((s) => s.kind === 'shift') ?? hits[0] ?? null
}

export function nextShift(shifts: Shift[], nowMs: number) {
  const upcoming = shifts.filter((s) => s.startMs > nowMs)
  if (!upcoming.length) return null
  const firstMs = upcoming[0]!.startMs
  return upcoming.find((s) => s.startMs === firstMs && s.kind === 'shift') ?? upcoming[0]!
}

export function computeStatus(
  shifts: Shift[],
  nowMs: number,
  formatDay: (ymd: string) => string,
  copy: {
    untilEndHint: string
    untilNextHint: string
    noShift: string
    untilDutyEndHint?: string
    untilNextDutyHint?: string
  },
  formatTime: (hm: string) => string = (hm) => hm,
): StatusSnapshot {
  const current = activeShift(shifts, nowMs)
  if (current) {
    const total = Math.max(1, current.endMs - current.startMs)
    const remainMs = Math.max(0, current.endMs - nowMs)
    const duty = current.kind === 'duty'
    const hintTpl = duty ? (copy.untilDutyEndHint ?? copy.untilEndHint) : copy.untilEndHint
    return {
      state: 'on',
      titleKey: duty ? 'onDuty' : 'working',
      kind: current.kind,
      remainMs,
      progress: Math.min(1, remainMs / total),
      hint: hintTpl
        .replace('{start}', formatTime(current.start))
        .replace('{end}', formatTime(current.end))
        .replace('{day}', formatDay(current.date)),
    }
  }
  const next = nextShift(shifts, nowMs)
  if (next) {
    const duty = next.kind === 'duty'
    const hintTpl = duty ? (copy.untilNextDutyHint ?? copy.untilNextHint) : copy.untilNextHint
    return {
      state: 'off',
      titleKey: 'notWorking',
      kind: next.kind,
      remainMs: next.startMs - nowMs,
      progress: null,
      hint: hintTpl
        .replace('{start}', formatTime(next.start))
        .replace('{day}', formatDay(next.date)),
    }
  }
  return {
    state: 'off',
    titleKey: 'notWorking',
    kind: null,
    remainMs: 0,
    progress: null,
    hint: copy.noShift,
  }
}

export function shiftsToIcs(
  shifts: Shift[],
  opts: {
    name: string
    tzid: string
    calName?: string
    prodId?: string
    uidHost?: string
    
    refreshHours?: number
    
    stampMs?: number
  },
) {
  const stamp = toIcsUtc(opts.stampMs ?? Date.now())
  const refresh = Math.max(1, opts.refreshHours ?? 6)
  const calName = escapeIcs(opts.calName ?? 'Personal schedule')
  const prodId = opts.prodId ?? '-//personal-calendar//EN'
  const uidHost = opts.uidHost ?? 'personal-calendar'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${calName}`,
    `X-WR-TIMEZONE:${opts.tzid}`,
    `X-PUBLISHED-TTL:PT${refresh}H`,
    `REFRESH-INTERVAL;VALUE=DURATION:PT${refresh}H`,
  ]
  for (const s of shifts) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${s.kind === 'duty' ? 'duty-' : ''}${s.date}@${uidHost}`,
      `DTSTAMP:${stamp}`,
      `LAST-MODIFIED:${stamp}`,
      `DTSTART:${toIcsUtc(s.startMs)}`,
      `DTEND:${toIcsUtc(s.endMs)}`,
      `SUMMARY:${escapeIcs(opts.name)} · ${s.kind === 'duty' ? 'Duty · ' : ''}${s.start}–${s.end}`,
      `DESCRIPTION:${escapeIcs(`${s.start} to ${s.end} (${opts.tzid})`)}`,
      'TRANSP:OPAQUE',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

function toIcsUtc(ms: number) {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
}

function escapeIcs(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

export function todayInZone(cfg: ScheduleFile, nowMs = Date.now()) {
  return wallDate(nowMs, cfg.profile.timezone)
}

export { formatMs }
