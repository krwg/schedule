import type { HolidayPack, Lang, ThemeMode } from '@calendar/config/types'
import { LANGS, LANG_LABELS } from '@calendar/config/langs'
import { HOLIDAY_OPTIONS, THEME_OPTIONS } from './factory'
import { t, type UiKey, type UiLang } from './i18n'

const HOLIDAY_COPY: Record<HolidayPack, { title: UiKey; hint: UiKey }> = {
  ru: { title: 'holidayRu', hint: 'holidayRuHint' },
  eu: { title: 'holidayEu', hint: 'holidayEuHint' },
  us: { title: 'holidayUs', hint: 'holidayUsHint' },
  custom: { title: 'holidayCustom', hint: 'holidayCustomHint' },
  none: { title: 'holidayNone', hint: 'holidayNoneHint' },
}

const THEME_COPY: Record<ThemeMode, { title: UiKey; hint: UiKey }> = {
  auto: { title: 'themeAuto', hint: 'autoHint' },
  light: { title: 'themeLight', hint: 'lightHint' },
  dark: { title: 'themeDark', hint: 'darkHint' },
}

export function HolidayChoices({
  value,
  onChange,
  lang,
}: {
  value: HolidayPack
  onChange: (pack: HolidayPack) => void
  lang: UiLang
}) {
  return (
    <div className="choice-grid">
      {HOLIDAY_OPTIONS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`choice${value === item.id ? ' on' : ''}`}
          onClick={() => onChange(item.id)}
        >
          <span className="choice-title">{t(lang, HOLIDAY_COPY[item.id].title)}</span>
          <span className="choice-hint">{t(lang, HOLIDAY_COPY[item.id].hint)}</span>
        </button>
      ))}
    </div>
  )
}

export function LanguageChoices({
  value,
  onChange,
}: {
  value: Lang[]
  onChange: (langs: Lang[]) => void
}) {
  return (
    <div className="choice-grid langs">
      {LANGS.map((lang) => {
        const on = value.includes(lang)
        return (
          <button
            key={lang}
            type="button"
            className={`choice lang${on ? ' on' : ''}`}
            onClick={() => {
              if (on) {
                const next = value.filter((item) => item !== lang)
                if (next.length) onChange(next)
              } else onChange([...value, lang])
            }}
          >
            <span className="choice-check" aria-hidden>
              {on ? '✓' : ''}
            </span>
            <span className="choice-title" lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              {LANG_LABELS[lang]}
            </span>
            <span className="choice-code">{lang.toUpperCase()}</span>
          </button>
        )
      })}
    </div>
  )
}

export function ThemeChoices({
  value,
  onChange,
  lang,
}: {
  value: ThemeMode[]
  onChange: (themes: ThemeMode[]) => void
  lang: UiLang
}) {
  return (
    <div className="choice-grid themes">
      {THEME_OPTIONS.map((item) => {
        const on = value.includes(item.id)
        return (
          <button
            key={item.id}
            type="button"
            className={`choice theme ${item.id}${on ? ' on' : ''}`}
            onClick={() => {
              if (on) {
                const next = value.filter((theme) => theme !== item.id)
                if (next.length) onChange(next)
              } else onChange([...value, item.id])
            }}
          >
            <span className={`theme-swatch ${item.id}`} aria-hidden />
            <span className="choice-title">{t(lang, THEME_COPY[item.id].title)}</span>
            <span className="choice-hint">{t(lang, THEME_COPY[item.id].hint)}</span>
          </button>
        )
      })}
    </div>
  )
}
