import { HolidayMark } from './HolidayMark'
import { SeasonMark } from './SeasonMark'
import type { ActiveSeason } from '../../engine/season'
import { dowLabels } from '../../engine/format'
import { useIsMobileLayout } from '../hooks/useMediaQuery'
import { formatHmRange, shouldCompactHours } from '../../engine/hours'
import { holidayForYmd, holidayTitle } from '../../engine/holidays'
import { spillFromPrev } from '../../engine/schedule'
import { localizedText, markColor } from '../../engine/events'
import type { AbsenceEntry, EventEntry, HolidayEntry, HourMode, Lang, MarkDef, Shift } from '../../config/types'
import { addDays, dowMon0, parseYmd, weekDates } from '../../engine/time'

export function WeekView({
  anchor,
  weekStartsOn,
  lang,
  today,
  selected,
  starts,
  dutyStarts,
  hourMode,
  holidays,
  marks = [],
  eventsByDate,
  absencesByDate,
  season,
  offLabel,
  todayLabel,
  onSelect,
}: {
  anchor: string
  weekStartsOn: 0 | 1
  lang: Lang
  today: string
  selected: string
  starts: Map<string, Shift>
  dutyStarts: Map<string, Shift>
  hourMode: HourMode
  holidays: readonly HolidayEntry[]
  marks?: readonly MarkDef[]
  eventsByDate?: Map<string, EventEntry[]>
  absencesByDate?: Map<string, AbsenceEntry>
  season?: ActiveSeason | null
  offLabel: string
  todayLabel: string
  onSelect: (ymd: string) => void
}) {
  const days = weekDates(anchor, weekStartsOn)
  const labels = dowLabels(lang)
  const mobile = useIsMobileLayout()
  const compact = shouldCompactHours(hourMode, lang, mobile)
  return (
    <div className="week-grid">
      {days.map((ymd) => {
        const shift = starts.get(ymd)
        const duty = dutyStarts.get(ymd)
        const prev = starts.get(addDays(ymd, -1))
        const prevDuty = dutyStarts.get(addDays(ymd, -1))
        const work = Boolean(shift)
        const dutyStart = Boolean(duty)
        const spill = spillFromPrev(prev)
        const dutySpill = spillFromPrev(prevDuty)
        const { d } = parseYmd(ymd)
        const holiday = holidayForYmd(ymd, holidays)
        const holidayName = holiday ? holidayTitle(holiday, lang) : null
        const dayEvents = eventsByDate?.get(ymd) ?? []
        let meta = offLabel
        if (spill && work && shift && prev) {
          meta = `${formatHmRange('00:00', prev.end, hourMode, lang, { compact })} · ${formatHmRange(shift.start, shift.end, hourMode, lang, { compact })}`
        } else if (work && shift) {
          meta = formatHmRange(shift.start, shift.end, hourMode, lang, { compact })
        } else if (dutyStart && duty) {
          meta = formatHmRange(duty.start, duty.end, hourMode, lang, { compact })
        } else if (spill && prev) {
          meta = formatHmRange('00:00', prev.end, hourMode, lang, { compact })
        } else if (dutySpill && prevDuty) {
          meta = formatHmRange('00:00', prevDuty.end, hourMode, lang, { compact })
        }
        return (
          <button
            key={ymd}
            type="button"
            className={`week-card${work || spill ? ' is-work' : ''}${dutyStart || dutySpill ? ' is-duty' : ''}${absencesByDate?.get(ymd) ? ` is-absence is-${absencesByDate.get(ymd)?.kind}` : ''}${holiday ? ` is-holiday is-holiday-${holiday.mark}` : ''}${ymd === selected ? ' is-selected' : ''}`}
            onClick={() => onSelect(ymd)}
          >
            <span className="dow">
              {labels[dowMon0(ymd)]}
              {ymd === today ? ` · ${todayLabel}` : ''}
            </span>
            <span className="date">
              {d}
              {holiday ? (
                <span className={`holiday-mark holiday-${holiday.mark} inline`} title={holidayName ?? undefined}>
                  <HolidayMark mark={holiday.mark} size={16} />
                </span>
              ) : null}
            </span>
            <span className="meta">{meta}</span>
            {dutyStart ? (
              season ? (
                <span className="event-dots">
                  <SeasonMark size={12} color="var(--duty)" />
                </span>
              ) : (
                <span className="duty-pill" aria-hidden />
              )
            ) : null}
            {absencesByDate?.get(ymd) ? (
              season ? (
                <span className="event-dots">
                  <SeasonMark size={12} color={absencesByDate.get(ymd)?.kind === 'sick' ? '#d46a8a' : '#3d9a78'} />
                </span>
              ) : (
                <span
                  className="absence-pill"
                  style={{ background: absencesByDate.get(ymd)?.kind === 'sick' ? '#d46a8a' : '#3d9a78' }}
                  aria-hidden
                />
              )
            ) : null}
            {dayEvents.length ? (
              <span className="event-dots">
                {dayEvents.slice(0, 3).map((event, i) =>
                  season ? (
                    <SeasonMark
                      key={`${event.mark}-${i}`}
                      size={11}
                      color={markColor(marks, event.mark)}
                    />
                  ) : (
                    <i
                      key={`${event.mark}-${i}`}
                      title={localizedText(event.title, lang, event.mark)}
                      style={{ background: markColor(marks, event.mark) }}
                    />
                  ),
                )}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
