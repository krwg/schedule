import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

const calendar = JSON.parse(readFileSync(new URL('../calendar.config.json', import.meta.url), 'utf8')) as {
  site: { storagePrefix: string }
}
const prefix = calendar.site.storagePrefix

async function prepareCalendar(page: Page, opts: { hours: 'h12' | 'h24'; date: string }) {
  await page.addInitScript(
    ({ hours, prefix: key }) => {
      localStorage.setItem(`${key}.hours`, hours)
      localStorage.setItem(`${key}.season`, 'off')
      localStorage.setItem(`${key}.theme`, 'dark')
    },
    { hours: opts.hours, prefix },
  )
  await page.goto(`/?lang=en&date=${opts.date}`)
  await page.getByRole('tab', { name: 'Month' }).click()
  const grid = page.locator('.month-wrap')
  await expect(grid).toBeVisible()
  return grid
}

test.describe('visual snapshots', () => {
  test('status card', async ({ page }) => {

    await page.clock.install({ time: new Date('2026-11-30T12:00:00+03:00') })
    await page.addInitScript((key) => {
      localStorage.setItem(`${key}.season`, 'off')
      localStorage.setItem(`${key}.hours`, 'h24')
    }, prefix)
    await page.goto('/?lang=en&date=2026-12-01')
    const card = page.locator('.status-card')
    await expect(card).toBeVisible()
    await expect(card).toContainText('Off duty, until the shift starts')
    await expect(card).toHaveScreenshot('status-card.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.02,
    })
  })

  test('december 2026 month grid', async ({ page }) => {
    const grid = await prepareCalendar(page, { hours: 'h24', date: '2026-12-01' })
    await expect(grid).toHaveScreenshot('december-grid.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.03,
    })
  })
})

test.describe('override months 2027', () => {
  test('november 2027 desktop 24h shows 20:30 and 19:30', async ({ page }) => {
    const grid = await prepareCalendar(page, { hours: 'h24', date: '2027-11-15' })
    await expect(grid).toContainText('20:30–08:30')
    await expect(grid).toContainText('19:30–07:30')
    await expect(grid).toHaveScreenshot('nov-2027-overrides-desktop.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.03,
    })
  })

  test('december 2027 desktop 24h shows 20:30 overrides', async ({ page }) => {
    const grid = await prepareCalendar(page, { hours: 'h24', date: '2027-12-15' })
    await expect(grid).toContainText('20:30–08:30')
    await expect(grid).toContainText('21:00–09:00')
    await expect(grid).toHaveScreenshot('dec-2027-overrides-desktop.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.03,
    })
  })

  test('november 2027 mobile compact 12h', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const grid = await prepareCalendar(page, { hours: 'h12', date: '2027-11-15' })

    await expect(grid).toContainText('8:30p–8:30a')
    await expect(grid).toContainText('7:30p–7:30a')
    await expect(grid).toHaveScreenshot('nov-2027-overrides-mobile.png', {
      animations: 'disabled',
      maxDiffPixelRatio: 0.04,
    })
  })
})
