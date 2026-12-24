import type { Lang } from '../config/types'
import { isLang } from '../config/langs'

export function isEmbedMode() {
  return new URLSearchParams(window.location.search).get('embed') === '1'
}

export function readUrlState() {
  const params = new URLSearchParams(window.location.search)
  const lang = params.get('lang')
  const date = params.get('date')
  return {
    lang: isLang(lang) ? lang : null,
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    embed: params.get('embed') === '1',
  }
}

export function writeUrlState(opts: {
  lang: Lang
  date: string
  embed?: boolean
  replace?: boolean
}) {
  const replace = opts.replace !== false
  const url = new URL(window.location.href)
  url.searchParams.set('lang', opts.lang)
  url.searchParams.set('date', opts.date)
  if (opts.embed) url.searchParams.set('embed', '1')
  else url.searchParams.delete('embed')
  const next = `${url.pathname}?${url.searchParams.toString()}${url.hash}`
  if (replace) window.history.replaceState(null, '', next)
  else window.history.pushState(null, '', next)
  return url.toString()
}
