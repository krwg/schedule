
export function SeasonMark({
  size = 14,
  variant = 'solid',
  className = '',
  color,
}: {
  size?: number
  variant?: 'solid' | 'outline'
  className?: string
  color?: string
}) {
  const stroke = variant === 'outline' ? 1.35 : 1.6
  const cls = `season-mark season-winter${className ? ` ${className}` : ''}`

  return (
    <svg className={cls} width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden style={color ? { color } : undefined}>
      <path
        d="M8 1.2v13.6M1.2 8h13.6M3.2 3.2l9.6 9.6M12.8 3.2l-9.6 9.6"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
      />
      <path
        d="M8 3.2l1.1-1.1M8 3.2l-1.1-1.1M8 12.8l1.1 1.1M8 12.8l-1.1 1.1M3.2 8l-1.1 1.1M3.2 8l-1.1-1.1M12.8 8l1.1 1.1M12.8 8l1.1-1.1"
        stroke="currentColor"
        strokeWidth={stroke * 0.85}
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  )
}
