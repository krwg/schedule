import type { HolidayMarkId } from '../../config/types'
import { TreeMark } from './TreeMark'


function SparkMark({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="spark-mark"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
    >
      <path
        d="M8 1.2l1.05 3.4 3.55.15-2.8 2.2.95 3.45L8 8.7 5.25 10.4l.95-3.45-2.8-2.2 3.55-.15L8 1.2Z"
        fill="currentColor"
        opacity="0.95"
      />
      <path
        d="M8 0.6v2.2M8 13.2v2.2M0.6 8h2.2M13.2 8h2.2M2.6 2.6l1.5 1.5M11.9 11.9l1.5 1.5M13.4 2.6l-1.5 1.5M4.1 11.9l-1.5 1.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  )
}

export function HolidayMark({
  mark,
  size = 14,
}: {
  mark: HolidayMarkId
  size?: number
}) {
  if (mark === 'spark') return <SparkMark size={size} />
  return <TreeMark size={size} />
}
