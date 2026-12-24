import { calendar } from '../config/load'
import { assertCalendar } from '../config/validate'
import type { CalendarConfig } from '../config/types'


export async function loadSiteCalendar(): Promise<CalendarConfig> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}calendar.config.json`, { cache: 'no-store' })
    if (!response.ok) return calendar
    const parsed = (await response.json()) as CalendarConfig
    assertCalendar(parsed)
    return parsed
  } catch {
    return calendar
  }
}
