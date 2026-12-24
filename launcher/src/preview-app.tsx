import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { CalendarConfig } from '@calendar/config/types'
import { setStoragePrefix } from '@calendar/config/storage'
import { CalendarApp } from '@calendar/site/App'
import '@calendar/site/styles.css'
import { t, uiLang } from './i18n'

declare global {
  interface Window {
    __schedulePreview?: CalendarConfig
    __scheduleUiLang?: 'ru' | 'en'
  }
}

function readParentConfig(): CalendarConfig | null {
  try {
    return window.parent.__schedulePreview ?? window.__schedulePreview ?? null
  } catch {
    return window.__schedulePreview ?? null
  }
}

function PreviewRoot() {
  const [cfg, setCfg] = useState<CalendarConfig | null>(() => readParentConfig())

  useEffect(() => {
    const apply = (next: CalendarConfig) => {
      setStoragePrefix(`${next.site.storagePrefix}.preview`)
      setCfg(next)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'calendar-preview' || !event.data.config) return
      apply(event.data.config as CalendarConfig)
    }
    window.addEventListener('message', onMessage)
    window.parent.postMessage({ type: 'calendar-preview-ready' }, '*')
    const id = window.setInterval(() => {
      const next = readParentConfig()
      if (next) apply(next)
    }, 200)
    return () => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(id)
    }
  }, [])

  if (!cfg) {
    return (
      <div className="preview-wait">
        <span className="preview-spinner" />
        <span>{t(uiLang(window.parent.__scheduleUiLang ?? window.__scheduleUiLang), 'loadingCalendar')}</span>
      </div>
    )
  }
  return <CalendarApp config={cfg} preview />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreviewRoot />
  </StrictMode>,
)
