const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export function isTime(value: string) {
  return TIME.test(value)
}

export function isDate(value: string) {
  return DATE.test(value)
}

export function formatVersion(version: string) {
  const clean = version.trim().replace(/^v/i, '').replace(/^\[/, '').replace(/\]$/, '')
  return `[${clean || '—'}]`
}

function maskTime(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}:${digits.slice(2)}`
}

function ymdToDisplay(value: string) {
  if (!isDate(value)) return value.replace(/[^\d.]/g, '').slice(0, 10)
  const [y, m, d] = value.split('-')
  return `${d}.${m}.${y}`
}

function displayToYmd(display: string) {
  const digits = display.replace(/\D/g, '').slice(0, 8)
  if (digits.length !== 8) return ''
  const d = digits.slice(0, 2)
  const m = digits.slice(2, 4)
  const y = digits.slice(4)
  const ymd = `${y}-${m}-${d}`
  return isDate(ymd) ? ymd : ''
}

export function TimeField({
  value,
  onChange,
  invalid,
}: {
  value: string
  onChange: (value: string) => void
  invalid?: boolean
}) {
  return (
    <input
      className={invalid ? 'invalid' : ''}
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      placeholder="09:00"
      value={value}
      onChange={(e) => onChange(maskTime(e.target.value))}
      onBlur={() => {
        if (/^\d{1,2}$/.test(value)) onChange(`${value.padStart(2, '0')}:00`)
      }}
    />
  )
}

export function DateField({
  value,
  onChange,
  invalid,
  lang = 'ru',
}: {
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  lang?: 'ru' | 'en'
}) {
  return (
    <input
      className={invalid ? 'invalid' : ''}
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      placeholder={lang === 'en' ? 'dd.mm.yyyy' : 'дд.мм.гггг'}
      value={ymdToDisplay(value)}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 8)
        if (digits.length === 8) {
          onChange(displayToYmd(digits) || digits)
          return
        }
        if (digits.length > 4) onChange(`${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`)
        else if (digits.length > 2) onChange(`${digits.slice(0, 2)}.${digits.slice(2)}`)
        else onChange(digits)
      }}
    />
  )
}
