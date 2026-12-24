
export function TreeMark({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="tree-mark"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
    >
      <path
        d="M8 1.5L11.8 6.2H10.2L12.4 9.2H10.6L13 12.2H3L5.4 9.2H3.6L5.8 6.2H4.2L8 1.5Z"
        fill="currentColor"
        opacity="0.95"
      />
      <rect x="7.15" y="12" width="1.7" height="2.3" rx="0.4" fill="currentColor" opacity="0.75" />
      <circle cx="8" cy="4.2" r="0.7" fill="#ffd666" />
    </svg>
  )
}
