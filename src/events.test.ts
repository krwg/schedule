import { describe, expect, it } from 'vitest'
import { indexEvents, localizedText, markColor } from './engine/events'

describe('event marks', () => {
  it('indexes events by date and resolves colors', () => {
    const marks = [{ id: 'trip', color: '#3366ff', label: { en: 'Trip', ru: 'Поездка' } }]
    const events = [{ date: '2027-01-04', mark: 'trip', title: { en: 'Train', ru: 'Поезд' } }]
    expect(indexEvents(events).get('2027-01-04')).toHaveLength(1)
    expect(markColor(marks, 'trip')).toBe('#3366ff')
    expect(localizedText(events[0]!.title, 'ru')).toBe('Поезд')
    expect(localizedText({ en: 'Train' }, 'de')).toBe('Train')
  })
})
