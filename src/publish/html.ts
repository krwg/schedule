import type { CalendarConfig } from '../config/types'

function escapeAttr(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function joinUrl(siteUrl: string, file: string) {
  return `${siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`}${file}`
}


export function applyIndexHtml(html: string, cfg: CalendarConfig) {
  const title = escapeAttr(cfg.site.title)
  const description = escapeAttr(`${cfg.site.description} ${cfg.profile.timezoneLabel}.`)
  const siteUrl = escapeAttr(cfg.site.siteUrl)
  const image = escapeAttr(joinUrl(cfg.site.siteUrl, cfg.site.ogImage))
  const base = cfg.site.basePath
  const tokens: Record<string, string> = {
    '{{SITE_TITLE}}': title,
    '{{SITE_DESCRIPTION}}': description,
    '{{SITE_URL}}': siteUrl,
    '{{OG_IMAGE}}': image,
    '{{BASE_PATH}}': base,
    '{{OG_ALT}}': escapeAttr(`${cfg.site.title} — personal shift calendar`),
  }
  let out = html
  for (const [token, value] of Object.entries(tokens)) {
    out = out.replaceAll(token, value)
  }
  return out
}

export function injectOgMeta(
  html: string,
  opts: { title: string; description: string; image: string },
) {
  const title = escapeAttr(opts.title)
  const description = escapeAttr(opts.description)
  const image = escapeAttr(opts.image)
  let next = html
    .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />`)
    .replace(
      /<meta property="og:description"[^>]*>/,
      `<meta property="og:description" content="${description}" />`,
    )
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${title}" />`)
    .replace(
      /<meta name="twitter:description"[^>]*>/,
      `<meta name="twitter:description" content="${description}" />`,
    )

  if (!next.includes('og:image:width')) {
    const imageBlock = [
      `<meta property="og:image" content="${image}" />`,
      `<meta property="og:image:secure_url" content="${image}" />`,
      `<meta property="og:image:type" content="image/jpeg" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
    ].join('\n    ')
    next = next.replace(/<meta property="og:image"[^>]*>/, imageBlock)
  }
  return next
}
