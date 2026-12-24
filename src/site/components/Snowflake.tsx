import { SeasonMark } from './SeasonMark'


export function Snowflake({
  className = '',
  size = 14,
  variant = 'solid',
}: {
  className?: string
  size?: number
  variant?: 'solid' | 'outline'
}) {
  return <SeasonMark size={size} variant={variant} className={className} />
}
