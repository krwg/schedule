import { HolidayMark } from './HolidayMark'
import { SeasonMark } from './SeasonMark'
import { dowLabels } from '../../engine/format'
import { useIsMobileLayout } from '../hooks/useMediaQuery'
import { formatHm, formatHmRange, shouldCompactHours } from '../../engine/hours'
import { holidayForYmd, holidayTitle } from '../../engine/holidays'
import { spillFromPrev } from '../../engine/schedule'
import type { ActiveSeason } from '../../engine/season'
import { markColor } from '../../engine/events'
import type { AbsenceEntry, EventEntry, HolidayEntry, HourMode, Lang, MarkDef, Shift } from '../../config/types'
import { addDays, monthMatrix, parseYmd } from '../../engine/time'

export function MonthView({
  year,
  month,
  weekStartsOn,
  lang,
  today,
  selected,
  starts,
  dutyStarts,
  season,
  hourMode,
  holidays,
  marks = [],
  eventsByDate,
  absencesByDate,
  onSelect,
}: {
  year: number
  month: number
  weekStartsOn: 0 | 1
  lang: Lang
  today: string
  selected: string
  starts: Map<string, Shift>
  dutyStarts: Map<string, Shift>
  season: ActiveSeason | null
  hourMode: HourMode
  holidays: readonly HolidayEntry[]
  marks?: readonly MarkDef[]
  eventsByDate?: Map<string, EventEntry[]>
  absencesByDate?: Map<string, AbsenceEntry>
  onSelect: (ymd: string) => void
}) {
  const mobile = useIsMobileLayout()
  const days = monthMatrix(year, month, weekStartsOn)
  const labels = dowLabels(lang)
  const compact = shouldCompactHours(hourMode, lang, mobile)

  return (
    <div className="month-wrap">
      <div className="weekday-row">
        {labels.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="month-grid" role="grid">
        {days.map((ymd) => {
          const { m, d } = parseYmd(ymd)
          const shift = starts.get(ymd)
          const duty = dutyStarts.get(ymd)
          const prev = starts.get(addDays(ymd, -1))
          const prevDuty = dutyStarts.get(addDays(ymd, -1))
          const work = Boolean(shift)
          const dutyStart = Boolean(duty)
          const spillOnly = !work && spillFromPrev(prev)
          const dutySpillOnly = !dutyStart && spillFromPrev(prevDuty)
          const holiday = holidayForYmd(ymd, holidays)
          const holidayName = holiday ? holidayTitle(holiday, lang) : null
          const dayEvents = eventsByDate?.get(ymd) ?? []
          const absence = absencesByDate?.get(ymd)
          const classes = [
            'day-cell',
            m !== month ? 'is-outside' : '',
            work ? 'is-work' : '',
            spillOnly ? 'is-spill' : '',
            dutyStart ? 'is-duty' : '',
            dutySpillOnly ? 'is-duty-spill' : '',
            absence ? `is-absence is-${absence.kind}` : '',
            holiday ? `is-holiday is-holiday-${holiday.mark}` : '',
            ymd === today ? 'is-today' : '',
            ymd === selected ? 'is-selected' : '',
          ]
            .filter(Boolean)
            .join(' ')
          const meta = shift
            ? formatHmRange(shift.start, shift.end, hourMode, lang, { compact })
            : duty
              ? formatHmRange(duty.start, duty.end, hourMode, lang, { compact })
              : prev && spillFromPrev(prev)
                ? `–${formatHm(prev.end, hourMode, lang, { compact })}`
                : prevDuty && spillFromPrev(prevDuty)
                  ? `–${formatHm(prevDuty.end, hourMode, lang, { compact })}`
                  : ''
          return (
            <button
              key={ymd}
              type="button"
              className={`${classes} pressable`}
              onClick={() => onSelect(ymd)}
              aria-current={ymd === today ? 'date' : undefined}
              aria-label={holidayName ? `${d}, ${holidayName}` : undefined}
            >
              <span className="day-num">{d}</span>
              {holiday ? (
                <span className={`holiday-mark holiday-${holiday.mark}`} title={holidayName ?? undefined}>
                  <HolidayMark mark={holiday.mark} size={15} />
                </span>
              ) : null}
              {absence ? (
                season ? (
                  <span className="work-mark absence-mark">
                    <SeasonMark size={13} color={absence.kind === 'vacation' ? 'var(--vacation)' : 'var(--danger)'} />
                  </span>
                ) : (
                  <span className="absence-pill" aria-hidden />
                )
              ) : (
                <>
                  {work ? (
                    season ? (
                      <span className="work-mark">
                        <SeasonMark size={13} variant="solid" />
                      </span>
                    ) : (
                      <span className="work-pill" aria-hidden />
                    )
                  ) : null}
                  {dutyStart ? (
                    season ? (
                      <span className="work-mark duty-snow">
                        <SeasonMark size={13} color="var(--duty)" />
                      </span>
                    ) : (
                      <span className="duty-pill" aria-hidden />
                    )
                  ) : null}
                </>
              )}
              {dayEvents.length ? (
                <span className="event-dots" aria-hidden>
                  {dayEvents.slice(0, 3).map((event, i) =>
                    season ? (
                      <SeasonMark key={`${event.mark}-${i}`} size={11} color={markColor(marks, event.mark)} />
                    ) : (
                      <i key={`${event.mark}-${i}`} style={{ background: markColor(marks, event.mark) }} />
                    ),
                  )}
                </span>
              ) : null}
              {spillOnly && season && !absence ? (
                <span className="work-mark is-spill-mark">
                  <SeasonMark size={11} variant="outline" />
                </span>
              ) : null}
              {meta ? <span className="cell-meta">{meta}</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
