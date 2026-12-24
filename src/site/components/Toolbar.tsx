import type { ViewMode } from '../../config/types'

export function Toolbar({
  title,
  view,
  showToday,
  onView,
  onToday,
  onPrev,
  onNext,
  labels,
}: {
  title: string
  view: ViewMode
  showToday: boolean
  onView: (v: ViewMode) => void
  onToday: () => void
  onPrev: () => void
  onNext: () => void
  labels: { month: string; week: string; day: string; today: string }
}) {
  return (
    <header className="toolbar">
      <h2 className="view-title">{title}</h2>
      <div className="toolbar-right">
        <div className="seg" role="tablist">
          {(['month', 'week', 'day'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              className={`seg-btn pressable${view === v ? ' is-active' : ''}`}
              onClick={() => onView(v)}
            >
              {labels[v]}
            </button>
          ))}
        </div>
        {showToday ? (
          <button type="button" className="btn ghost pressable toolbar-today" onClick={onToday}>
            {labels.today}
          </button>
        ) : null}
        <div className="nav-group">
          <button type="button" className="btn icon pressable" onClick={onPrev} aria-label="Previous">
            <Chevron dir="left" />
          </button>
          <button type="button" className="btn icon pressable" onClick={onNext} aria-label="Next">
            <Chevron dir="right" />
          </button>
        </div>
      </div>
    </header>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="11" height="18" viewBox="0 0 11 18" fill="none" aria-hidden>
      <path
        d={dir === 'left' ? 'M10 1L2 9l8 8' : 'M1 1l8 8-8 8'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
