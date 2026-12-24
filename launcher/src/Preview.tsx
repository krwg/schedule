import { useEffect, useRef } from 'react'
import type { CalendarConfig } from '@calendar/config/types'
import { t, type UiLang } from './i18n'

declare global {
  interface Window {
    __schedulePreview?: CalendarConfig
    __scheduleUiLang?: UiLang
  }
}

export function Preview({ cfg, scheduleId, lang }: { cfg: CalendarConfig; scheduleId: string; lang: UiLang }) {
  const frame = useRef<HTMLIFrameElement>(null)

  function send() {
    window.__schedulePreview = cfg
    window.__scheduleUiLang = lang
    const child = frame.current?.contentWindow
    if (!child) return
    child.__schedulePreview = cfg
    child.__scheduleUiLang = lang
    child.postMessage({ type: 'calendar-preview', config: cfg }, '*')
  }

  useEffect(() => {
    send()
    const id = window.setInterval(send, 250)
    const stop = window.setTimeout(() => window.clearInterval(id), 4000)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(stop)
    }
  }, [cfg, scheduleId, lang])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'calendar-preview-ready') send()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [cfg, lang])

  return (
    <div className="preview-frame">
      <iframe
        key={scheduleId}
        ref={frame}
        title={t(lang, 'preview')}
        src="./preview.html"
        onLoad={send}
      />
    </div>
  )
}
