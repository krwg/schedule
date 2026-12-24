


import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { calendar } from '../src/config/load'
import { assertCalendar } from '../src/config/validate'
import { buildIcsBody, buildIcsMeta } from '../src/publish/ics'
import { buildManifest, buildServiceWorker } from '../src/publish/pwa'
import { buildOgSnippet, buildStatusPayload, buildStatusSchema } from '../src/publish/status'
import { buildBusyIntervals } from '../src/engine/schedule'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
assertCalendar(calendar)

const publicDir = join(root, 'public')
mkdirSync(publicDir, { recursive: true })
mkdirSync(join(root, 'schemas'), { recursive: true })

const nowMs = Date.now()
const status = buildStatusPayload(calendar, nowMs)
const schema = `${JSON.stringify(buildStatusSchema(calendar), null, 2)}\n`

writeFileSync(join(publicDir, 'calendar.config.json'), `${JSON.stringify(calendar, null, 2)}\n`)
writeFileSync(join(publicDir, 'status.json'), `${JSON.stringify(status, null, 2)}\n`)
writeFileSync(join(publicDir, 'og-snippet.html'), buildOgSnippet(status))
writeFileSync(join(publicDir, 'status.schema.json'), schema)
writeFileSync(join(root, 'schemas/status.schema.json'), schema)

if (calendar.features.ics) {
  const body = buildIcsBody(calendar, nowMs)
  const etag = createHash('sha256').update(body).digest('hex').slice(0, 16)
  const eventCount = buildBusyIntervals(calendar, nowMs).length
  const meta = buildIcsMeta(calendar, { nowMs, eventCount, etag })
  writeFileSync(join(publicDir, 'shifts.ics'), body)
  writeFileSync(join(publicDir, 'shifts.ics.meta.json'), `${JSON.stringify(meta, null, 2)}\n`)
  console.log(`Wrote public/shifts.ics (${eventCount} events, etag ${etag})`)
}

if (calendar.features.pwa) {
  writeFileSync(join(publicDir, 'manifest.webmanifest'), `${JSON.stringify(buildManifest(calendar), null, 2)}\n`)
  writeFileSync(join(publicDir, 'sw.js'), buildServiceWorker(calendar))
  console.log('Wrote public/manifest.webmanifest and public/sw.js')
}

const schemaRef = JSON.parse(readFileSync(join(root, 'schemas/calendar.schema.json'), 'utf8')) as {
  $id?: string
}
if (schemaRef.$id && !schemaRef.$id.includes(calendar.site.siteUrl.replace(/\/$/, ''))) {
  console.warn('schemas/calendar.schema.json $id does not match site.siteUrl — update the schema id if you forked.')
}

console.log(`Wrote public/status.json — ${status.ogTitle} — ${status.ogDescription}`)
