import { HolidayMark } from './HolidayMark'
import { SeasonMark } from './SeasonMark'
import type { ActiveSeason } from '../../engine/season'
import { dowLabels } from '../../engine/format'
import { useIsMobileLayout } from '../hooks/useMediaQuery'
import { formatHmRange, formatHourTick, shouldCompactHours } from '../../engine/hours'
import { holidayForYmd, holidayTitle } from '../../engine/holidays'
import { spillFromPrev } from '../../engine/schedule'
import { useNow } from '../hooks/useNow'
import { localizedText, markById, markColor } from '../../engine/events'
import type { AbsenceEntry, EventEntry, HolidayEntry, HourMode, Lang, MarkDef, ScheduleFile, Shift } from '../../config/types'
import { addDays, dowMon0, hmToRatio, parseYmd, wallParts } from '../../engine/time'

export function DayView({
  ymd,
  lang,
  cfg,
  starts,
  dutyStarts,
  hourMode,
  holidays,
  marks = [],
  events = [],
  absence,
  season,
  labels,
}: {
  ymd: string
  lang: Lang
  cfg: ScheduleFile
  starts: Map<string, Shift>
  dutyStarts: Map<string, Shift>
  hourMode: HourMode
  holidays: readonly HolidayEntry[]
  marks?: readonly MarkDef[]
  events?: readonly EventEntry[]
  absence?: AbsenceEntry
  season?: ActiveSeason | null
  labels: {
    off: string
    continuesFrom: string
    schedule: string
    onLine: string
    onDuty: string
    sick?: string
    vacation?: string
  }
}) {
  const nowMs = useNow(1000)
  const parsed = parseYmd(ymd)
  const { d } = parsed
  const shift = starts.get(ymd)
  const duty = dutyStarts.get(ymd)
  const prev = starts.get(addDays(ymd, -1))
  const prevDuty = dutyStarts.get(addDays(ymd, -1))
  const work = Boolean(shift)
  const dutyStart = Boolean(duty)
  const spill = spillFromPrev(prev)
  const dutySpill = spillFromPrev(prevDuty)
  const holiday = holidayForYmd(ymd, holidays)
  const holidayName = holiday ? holidayTitle(holiday, lang) : null
  const mobile = useIsMobileLayout()
  const compact = shouldCompactHours(hourMode, lang, mobile)
  const blocks: { from: string; to: string; kind: 'spill' | 'work' | 'duty' | 'duty-spill' }[] = []
  if (spill && prev) blocks.push({ from: '00:00', to: prev.end, kind: 'spill' })
  if (dutySpill && prevDuty) blocks.push({ from: '00:00', to: prevDuty.end, kind: 'duty-spill' })
  if (shift) blocks.push({ from: shift.start, to: shift.overnight ? '24:00' : shift.end, kind: 'work' })
  if (duty) blocks.push({ from: duty.start, to: duty.overnight ? '24:00' : duty.end, kind: 'duty' })

  const today = wallParts(nowMs, cfg.profile.timezone).date
  let nowLine: number | null = null
  if (ymd === today) {
    const w = wallParts(nowMs, cfg.profile.timezone)
    nowLine = (w.hour * 3600 + w.minute * 60 + w.second) / 86400
  }

  let meta = labels.off
  if (spill && work && shift && prev) {
    meta = `${formatHmRange('00:00', prev.end, hourMode, lang, { compact })} · ${formatHmRange(shift.start, shift.end, hourMode, lang, { compact })}`
  } else if (work && shift) {
    meta = formatHmRange(shift.start, shift.end, hourMode, lang, { compact })
  } else if (dutyStart && duty) {
    meta = formatHmRange(duty.start, duty.end, hourMode, lang, { compact })
  } else if (spill) {
    meta = `${labels.continuesFrom} ${addDays(ymd, -1)}`
  } else if (dutySpill) {
    meta = `${labels.continuesFrom} ${addDays(ymd, -1)}`
  }

  return (
    <div className="day-panel">
      <div
        className={`day-summary${work || spill ? ' is-work' : ''}${dutyStart || dutySpill ? ' is-duty' : ''}${absence ? ` is-absence is-${absence.kind}` : ''}${holiday ? ` is-holiday is-holiday-${holiday.mark}` : ''}`}
      >
        <span className="dow">{dowLabels(lang)[dowMon0(ymd)]}</span>
        <span className="date">
          {d}
          {holiday ? (
            <span className={`holiday-mark holiday-${holiday.mark} inline`} title={holidayName ?? undefined}>
              <HolidayMark mark={holiday.mark} size={18} />
            </span>
          ) : null}
        </span>
        <span className="meta">{meta}</span>
      </div>
      {absence || events.length ? (
        <ul className="event-list">
          {absence ? (
            <li>
              {season ? (
                <SeasonMark size={12} color={absence.kind === 'vacation' ? 'var(--vacation)' : 'var(--danger)'} />
              ) : (
                <i style={{ background: absence.kind === 'vacation' ? 'var(--vacation)' : 'var(--danger)' }} />
              )}
              <span>{absence.kind === 'sick' ? labels.sick ?? 'Sick leave' : labels.vacation ?? 'Vacation'}</span>
            </li>
          ) : null}
          {events.map((event, i) => {
            const mark = markById(marks, event.mark)
            const title = localizedText(event.title, lang, localizedText(mark?.label, lang, event.mark))
            const time = event.start && event.end ? `${event.start}–${event.end}` : event.start ?? ''
            return (
              <li key={`${event.mark}-${i}`}>
                {season ? (
                  <SeasonMark size={12} color={markColor(marks, event.mark)} />
                ) : (
                  <i style={{ background: markColor(marks, event.mark) }} />
                )}
                <span>{title}</span>
                {time ? <em>{time}</em> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      <section className="timeline">
        <div className="timeline-head">
          <h3>{labels.schedule}</h3>
          <span>{cfg.profile.timezoneLabel}</span>
        </div>
        <div className="timeline-track">
          {blocks.map((b) => {
            const left = hmToRatio(b.from) * 100
            const width = Math.max(0.8, hmToRatio(b.to === '24:00' ? '24:00' : b.to) * 100 - left)
            const timeLabel =
              b.to === '24:00'
                ? formatHmRange(b.from, '24:00', hourMode, lang, { compact })
                : formatHmRange(b.from, b.to, hourMode, lang, { compact })
            const status = b.kind === 'duty' || b.kind === 'duty-spill' ? labels.onDuty : labels.onLine
            const fullLabel = `${status} ${timeLabel}`
            return (
              <div
                key={`${b.kind}-${b.from}-${b.to}`}
                className={`tl-block${b.kind === 'spill' ? ' is-spill-block' : ''}${b.kind === 'duty' || b.kind === 'duty-spill' ? ' is-duty-block' : ''}${b.kind === 'duty-spill' ? ' is-spill-block' : ''}`}
                style={{ left: `${left}%`, width: `${width}%` }}
                title={fullLabel}
              >
                <span className="tl-block-status">{status}</span>
                <span className="tl-block-time">{timeLabel}</span>
              </div>
            )
          })}
          {nowLine != null ? (
            <div className="tl-now" style={{ left: `${nowLine * 100}%` }} />
          ) : null}
        </div>
        <div className={`timeline-hours${compact ? ' is-12h' : ''}`}>
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className={compact && h % 3 !== 0 ? 'is-minor' : undefined}>
              {compact && h % 3 !== 0 ? '' : formatHourTick(h, hourMode, lang, { compact })}
            </span>
          ))}
        </div>
      </section>
    </div>
  )
}
