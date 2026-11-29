import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { shopDisplayStatus } from '../../src/utils/shopDirectory'
import type { ShopDirectory } from '../../src/types'
import { openMobileTools } from './browse-tools'

const base = 'http://127.0.0.1:4173/bltbSch_201.github.io/rank/'
const placeId = 'guangzhou-shop-003'
const directories: Record<string, ShopDirectory> = JSON.parse(readFileSync('src/data/shop-directories.json', 'utf8'))
const shop = directories[placeId]!.shops.find(shop => shopDisplayStatus(shop, '2026-11-27') === 'open')!
const feedback = 'qa/?' + new URLSearchParams({ place: placeId, shop: shop.name })
const hash = Buffer.from(JSON.stringify({ v: 1, date: '2026-11-27', stops: [[placeId, shop.name], [placeId, shop.name], ['missing-place']] })).toString('base64url')

test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/**', route => route.fulfill({ json: [] }))
})

test('ordinary QA avoids the shop catalog; correction renders its shell before loading context', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.goto(base + 'qa/')
  await expect(page.getByLabel('建议类型')).toBeVisible()
  expect(requests.some(url => /shop-directories-|loadShopFeedback-/.test(url))).toBe(false)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/loadShopFeedback-*.js', async route => { await gate; await route.continue() })
  await page.goto(base + feedback)
  await expect(page.getByRole('heading', { name: '来，唠两句！' })).toBeVisible()
  await expect(page.getByText('正在读取店铺信息…')).toBeVisible()
  await expect(page.getByLabel('一句话说明')).toBeDisabled()
  release()
  await expect(page.locator('.feedback-context')).toContainText(shop.name)
  await expect(page.getByLabel('一句话说明')).toHaveValue(`营业状态：${shop.name}`.slice(0, 70))
})

test('failed correction data cannot submit an incomplete report and can reload', async ({ page }) => {
  await page.route('**/loadShopFeedback-*.js', route => route.abort())
  await page.goto(base + feedback)
  await expect(page.getByRole('button', { name: '刷新重试' })).toBeVisible()
  await expect(page.getByRole('button', { name: '前往 GitHub 提交' })).toBeDisabled()
  await page.unroute('**/loadShopFeedback-*.js')
  await page.getByRole('button', { name: '刷新重试' }).click()
  await expect(page.locator('.feedback-context')).toContainText(shop.name)
})

for (const width of [390, 1440]) {
  test(`route preview loads only its catalog and opens the full planner on demand at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 950 })
    const requests: string[] = []
    page.on('request', request => requests.push(request.url()))
    await page.goto(base + 'route/#' + hash)
    await expect(page.locator('.public-route-stops li')).toHaveCount(1)
    await expect(page.locator('.public-route-stops')).toContainText(shop.name)
    await expect(page.locator('.public-route-stops')).toContainText(shop.floor || '地址')
    expect(requests.some(url => /shop-directories-|TripPlanner-|RoutePlanner-/.test(url))).toBe(false)
    await page.getByRole('button', { name: '加入想逛清单', exact: true }).click()
    await expect(page.getByRole('button', { name: '已加入' })).toBeDisabled()
    await expect(page.getByText('已加入你的想逛清单，原有选择保留。可在本页管理想逛清单。')).toBeVisible()
    const manage = page.getByRole('button', { name: '管理想逛清单' })
    const back = page.getByRole('link', { name: '返回逛店榜单' })
    const manageBox = (await manage.boundingBox())!
    const backBox = (await back.boundingBox())!
    expect(backBox.x - (manageBox.x + manageBox.width)).toBeGreaterThanOrEqual(8)
    await manage.click()
    await expect(page.locator('.trip-plan-dialog')).toBeVisible()
    await expect(page.locator('.trip-plan-dialog')).toContainText(shop.name)
    expect(requests.some(url => /RoutePlanner-/.test(url))).toBe(true)
    await page.getByRole('button', { name: '关闭想逛清单' }).click()
    await page.getByRole('button', { name: '查看清单', exact: true }).click()
    await expect(page.locator('.trip-plan-dialog')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  for (const theme of ['day', 'night']) {
    test(`map and deferred detail retain responsive layout in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 950 })
      await page.addInitScript(theme => localStorage.setItem('tangbao-theme-v1', theme), theme)
      await page.goto(base + 'guide/')
      await expect(page.locator('.guide-hero h1')).toHaveText('去哪逛？')
      await expect(page.locator('.atlas-map')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.goto(base + 'guide/#/place/' + placeId)
      const title = page.locator('.detail-heading h1')
      await expect(title).toBeVisible()
      await expect(title).toHaveCSS('font-family', /Guide Cartoon/)
      await expect(page.locator('.detail-prose')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      if (width === 390) await page.screenshot({ path: `test-results/evidence/entry-detail-${theme}.png` })
    })

    test(`deferred styles preserve board controls after closing export in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 950 })
      await page.addInitScript(theme => localStorage.setItem('tangbao-theme-v1', theme), theme)
      const requests: string[] = []
      page.on('request', request => requests.push(request.url()))
      await page.goto(base)
      await openMobileTools(page)
      const button = page.getByRole('button', { name: '导出榜单', exact: true })
      const before = await button.evaluate(el => { const s = getComputedStyle(el); return [s.color, s.backgroundColor, s.fontSize, s.borderRadius] })
      expect(requests.some(url => /(?:PlaceDetail|ExportPanel)-.*\.css/.test(url))).toBe(false)
      await button.click()
      await expect(page.locator('.export-dialog')).toBeVisible()
      expect(requests.some(url => /ExportPanel-.*\.css/.test(url))).toBe(true)
      expect(await page.locator('.export-dialog').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await page.getByRole('button', { name: '关闭导出', exact: true }).click()
      expect(await button.evaluate(el => { const s = getComputedStyle(el); return [s.color, s.backgroundColor, s.fontSize, s.borderRadius] })).toEqual(before)
    })
  }
}
