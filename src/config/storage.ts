let prefix = 'calendar'

export function setStoragePrefix(next: string) {
  prefix = next.trim() || 'calendar'
}

export function storageKey(suffix: string) {
  return `${prefix}.${suffix}`
}
