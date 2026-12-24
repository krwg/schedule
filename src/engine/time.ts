export function pad(n: number, w = 2) {
  return String(n).padStart(w, '0')
}

export function parseYmd(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  return { y, m, d }
}

export function ymdFromUtcParts(y: number, m: number, d: number) {
  return `${y}-${pad(m)}-${pad(d)}`
}

export function addDays(ymd: string, delta: number) {
  const { y, m, d } = parseYmd(ymd)
  const dt = new Date(Date.UTC(y, m - 1, d + delta))
  return ymdFromUtcParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export function daysBetween(a: string, b: string) {
  const A = parseYmd(a)
  const B = parseYmd(b)
  const ms = Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)
  return Math.round(ms / 86400000)
}

export function wallParts(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0'
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
  }
}

export function wallDate(ms: number, timeZone: string) {
  return wallParts(ms, timeZone).date
}

export function zonedDateTimeToUtc(ymd: string, hm: string, timeZone: string) {
  const [year, month, day] = ymd.split('-').map(Number)
  const [hour, minute] = hm.split(':').map(Number)
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0)
  for (let i = 0; i < 4; i += 1) {
    const wall = wallParts(guess, timeZone)
    const [wy, wm, wd] = wall.date.split('-').map(Number)
    const want = Date.UTC(year, month - 1, day, hour, minute)
    const got = Date.UTC(wy, wm - 1, wd, wall.hour, wall.minute)
    guess += want - got
  }
  return guess
}

export function formatMs(ms: number) {
  const total = Math.max(0, ms)
  const h = Math.floor(total / 3_600_000)
  const m = Math.floor((total % 3_600_000) / 60_000)
  const s = Math.floor((total % 60_000) / 1000)
  const milli = Math.floor(total % 1000)
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(milli, 3)}`
}

export function hmToRatio(hm: string) {
  if (hm === '24:00') return 1
  const [h, m] = hm.split(':').map(Number)
  return (h * 60 + m) / (24 * 60)
}

export function monthMatrix(year: number, month: number, weekStartsOn = 1) {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const firstDow = first.getUTCDay()
  const startOffset = (firstDow - weekStartsOn + 7) % 7
  const start = new Date(Date.UTC(year, month - 1, 1 - startOffset))
  const days: string[] = []
  for (let i = 0; i < 42; i += 1) {
    const dt = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i))
    days.push(ymdFromUtcParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()))
  }
  while (days.length > 35) {
    const last = days.slice(-7)
    if (last.every((d) => parseYmd(d).m !== month)) days.splice(-7, 7)
    else break
  }
  return days
}

export function weekDates(anchorYmd: string, weekStartsOn = 1) {
  const { y, m, d } = parseYmd(anchorYmd)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  const offset = (dow - weekStartsOn + 7) % 7
  const start = addDays(anchorYmd, -offset)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function dowMon0(ymd: string) {
  const { y, m, d } = parseYmd(ymd)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}
