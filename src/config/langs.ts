export const LANGS = ['ru', 'en', 'es', 'zh', 'hi', 'ar', 'pt', 'fr', 'de', 'ja'] as const

export type Lang = (typeof LANGS)[number]

export const DEFAULT_LANGS: Lang[] = ['ru', 'en']

export const LANG_LABELS: Record<Lang, string> = {
  ru: 'Русский',
  en: 'English',
  es: 'Español',
  zh: '中文',
  hi: 'हिन्दी',
  ar: 'العربية',
  pt: 'Português',
  fr: 'Français',
  de: 'Deutsch',
  ja: '日本語',
}

export const LOCALES: Record<Lang, string> = {
  ru: 'ru-RU',
  en: 'en-US',
  es: 'es-ES',
  zh: 'zh-CN',
  hi: 'hi-IN',
  ar: 'ar',
  pt: 'pt-BR',
  fr: 'fr-FR',
  de: 'de-DE',
  ja: 'ja-JP',
}

export function isLang(value: string | null | undefined): value is Lang {
  return Boolean(value && (LANGS as readonly string[]).includes(value))
}

export function localeFor(lang: Lang) {
  return LOCALES[lang] ?? 'en-US'
}


export function prefersHour12(lang: Lang) {
  return lang === 'en'
}
