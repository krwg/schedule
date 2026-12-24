


import { calendar } from '../src/config/load'
import { validateCalendar } from '../src/config/validate'

const issues = validateCalendar(calendar)
const overrideCount = Object.keys(calendar.timeOverrides ?? {}).length
const dutyCount = calendar.duties?.length ?? 0

if (issues.length) {
  console.error(`FAIL: ${issues.length} calendar.config.json issue(s)`)
  for (const i of issues) console.error(`  • ${i.path}: ${i.message}`)
  process.exit(1)
}

console.log(
  `OK calendar.config.json — ${overrideCount} timeOverrides, ${dutyCount} duties, pattern ${calendar.pattern.from} → ${calendar.pattern.until}`,
)
console.log('Schema reference: schemas/calendar.schema.json')
