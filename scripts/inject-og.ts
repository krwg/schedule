import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { calendar } from '../src/config/load'
import { injectOgMeta } from '../src/publish/html'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const snippetPath = join(root, 'public/og-snippet.html')
const statusPath = join(root, 'public/status.json')
const indexPath = join(root, 'dist/index.html')

if (!existsSync(indexPath)) {
  console.warn('inject-og: skip (missing dist/index.html)')
  process.exit(0)
}

let html = readFileSync(indexPath, 'utf8')
const fallback = {
  ogTitle: calendar.site.title,
  ogDescription: `${calendar.site.description} ${calendar.profile.timezoneLabel}.`,
}

let payload = fallback
if (existsSync(statusPath)) {
  try {
    payload = { ...fallback, ...JSON.parse(readFileSync(statusPath, 'utf8')) }
  } catch {
    
  }
}

const title = payload.ogTitle || fallback.ogTitle
const description = payload.ogDescription || fallback.ogDescription
const image = `${calendar.site.siteUrl}${calendar.site.ogImage}`
html = injectOgMeta(html, { title, description, image })

if (existsSync(snippetPath)) {
  writeFileSync(
    snippetPath,
    `<!-- generated inject -->\n<meta property="og:title" content="${title.replace(/"/g, '&quot;')}" />\n<meta property="og:description" content="${description.replace(/"/g, '&quot;')}" />\n<meta name="description" content="${description.replace(/"/g, '&quot;')}" />\n`,
  )
}

writeFileSync(indexPath, html)
console.log('inject-og: patched dist/index.html →', title)
