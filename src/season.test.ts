import { describe, expect, it } from 'vitest'
import { isWinterMonth, nextSeasonMode, resolveSeason } from './engine/season'

describe('isWinterMonth', () => {
  it('keeps Nov–Feb as winter', () => {
    expect(isWinterMonth(11)).toBe(true)
    expect(isWinterMonth(12)).toBe(true)
    expect(isWinterMonth(1)).toBe(true)
    expect(isWinterMonth(2)).toBe(true)
  })

  it('leaves the rest of the year plain', () => {
    expect(isWinterMonth(3)).toBe(false)
    expect(isWinterMonth(6)).toBe(false)
    expect(isWinterMonth(9)).toBe(false)
    expect(isWinterMonth(10)).toBe(false)
  })
})

describe('resolveSeason', () => {
  it('returns null when off', () => {
    expect(resolveSeason('off', Date.now(), 'Europe/Moscow')).toBeNull()
  })

  it('honours an explicit winter pick', () => {
    expect(resolveSeason('winter', Date.now(), 'Europe/Moscow')).toBe('winter')
  })

  it('auto is winter only in Nov–Feb', () => {
    expect(resolveSeason('auto', Date.parse('2026-12-15T12:00:00+03:00'), 'Europe/Moscow')).toBe('winter')
    expect(resolveSeason('auto', Date.parse('2026-06-15T12:00:00+03:00'), 'Europe/Moscow')).toBeNull()
  })
})

describe('nextSeasonMode', () => {
  it('cycles Auto → Winter → Off → Auto', () => {
    expect(nextSeasonMode('auto')).toBe('winter')
    expect(nextSeasonMode('winter')).toBe('off')
    expect(nextSeasonMode('off')).toBe('auto')
  })
})
