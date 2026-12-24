import raw from '../../calendar.config.json'
import { assertCalendar } from './validate'
import type { CalendarConfig } from './types'


export const calendar = raw as CalendarConfig

assertCalendar(calendar)
