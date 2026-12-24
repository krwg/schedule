import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { loadSiteCalendar } from './loadSite'
import { setStoragePrefix } from '../config/storage'
import App from './App'
import './styles.css'

function prefersReducedData() {
  try {
    return window.matchMedia('(prefers-reduced-data: reduce)').matches
  } catch {
    return false
  }
}

async function boot() {
  const calendar = await loadSiteCalendar()
  setStoragePrefix(calendar.site.storagePrefix)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App config={calendar} />
    </StrictMode>,
  )

  if (
    calendar.features.pwa &&
    import.meta.env.PROD &&
    'serviceWorker' in navigator &&
    !prefersReducedData()
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
    })
  }
}

void boot()
