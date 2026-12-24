import { memo } from 'react'
import { Hint } from './Hint'
import { useNow } from '../hooks/useNow'
import { computeStatus, formatMs } from '../../engine/schedule'
import type { ActiveSeason } from '../../engine/season'
import type { Shift } from '../../config/types'

type Props = {
  shifts: Shift[]
  formatDay: (ymd: string) => string
  formatTime?: (hm: string) => string
  season?: ActiveSeason | null
  labels: {
    now: string
    working: string
    onDuty: string
    notWorking: string
    notWorkingUntil: string
    untilDutyEndHint: string
    untilNextDutyHint: string
    untilEndHint: string
    untilNextHint: string
    noShift: string
    statusHint: string
  }
}

export const StatusCard = memo(function StatusCard({ shifts, formatDay, formatTime, season, labels }: Props) {
  const now = useNow(48)
  const status = computeStatus(
    shifts,
    now,
    formatDay,
    {
      untilEndHint: labels.untilEndHint,
      untilNextHint: labels.untilNextHint,
      untilDutyEndHint: labels.untilDutyEndHint,
      untilNextDutyHint: labels.untilNextDutyHint,
      noShift: labels.noShift,
    },
    formatTime,
  )
  const title =
    status.titleKey === 'working'
      ? labels.working
      : status.titleKey === 'onDuty'
        ? labels.onDuty
        : status.remainMs > 0
          ? labels.notWorkingUntil
          : labels.notWorking
  const pct = status.progress == null ? 0 : Math.max(0.04, Math.min(1, status.progress))
  const seasonClass = season ? ` is-season is-${season}` : ''

  return (
    <section
      className={`status-card state-${status.state}${status.state === 'on' && status.kind === 'duty' ? ' is-duty' : ''}${seasonClass}`}
      aria-live="polite"
      aria-atomic="true"
    >
      {status.state === 'on' ? (
        <div className="status-fill" style={{ ['--fill' as string]: String(pct) }} aria-hidden>
          <span className="status-fill-wash" />
          <span className="status-fill-orb o1" />
          <span className="status-fill-orb o2" />
          <span className="status-fill-orb o3" />
          <span className="status-fill-sheen" />
          {season ? (
            <span className={`status-motes status-${season}`}>
              <i /><i /><i /><i /><i /><i />
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="status-content">
        <div className="status-top">
          <p className="status-label">{labels.now}</p>
          <Hint text={status.hint} label={labels.statusHint} />
        </div>
        <p className="status-title">{title}</p>
        <p className="status-timer">{formatMs(status.remainMs)}</p>
      </div>
    </section>
  )
})
