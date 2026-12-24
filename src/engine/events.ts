import type { EventEntry, Lang, LocalizedText, MarkDef } from '../config/types'

export function localizedText(value: LocalizedText | undefined, lang: Lang, fallback = '') {
  if (!value) return fallback
  if (typeof value === 'string') return value
  return value[lang] || value.en || value.ru || Object.values(value).find((v) => v?.trim()) || fallback
}

export function indexEvents(events: readonly EventEntry[] | undefined) {
  const map = new Map<string, EventEntry[]>()
  for (const event of events ?? []) {
    const list = map.get(event.date) ?? []
    list.push(event)
    map.set(event.date, list)
  }
  return map
}

export function markById(marks: readonly MarkDef[] | undefined, id: string) {
  return (marks ?? []).find((mark) => mark.id === id) ?? null
}

export function markColor(marks: readonly MarkDef[] | undefined, id: string) {
  return markById(marks, id)?.color ?? '#8e8e93'
}
