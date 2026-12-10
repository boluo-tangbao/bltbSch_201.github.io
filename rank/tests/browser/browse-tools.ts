import type { Page } from '@playwright/test'

export async function dismissVisitNotices(page: Page) {
  await page.addLocatorHandler(page.getByRole('button', { name: '知道了，继续看介绍', exact: true }), async button => { await button.click() })
}

export async function openMobileTools(page: Page) {
  const toggle = page.locator('.mobile-tools-toggle')
  await toggle.waitFor({ state: 'attached' })
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
}

export async function openTripEntry(page: Page) {
  const toggle = page.locator('.trip-entry-toggle')
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
}

export async function expandMobileBrowse(page: Page) {
  const toggle = page.locator('.mobile-detail-browse')
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
}
