import { test, expect } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'
const production = 'https://boluo-tangbao.github.io/bltbSch_201.github.io/rank/'
const prefix = new URL(production).pathname
const api = 'https://api.github.com/repos/boluo-tangbao/bltbSch_201.github.io'
const recentVisitors = { count: 26, startAt: '2026-11-25T00:11:00Z', endAt: '2026-12-02T00:11:00Z' }

function serveDist(page) {
  return page.route('https://boluo-tangbao.github.io/**', route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname)
    if (!path.startsWith(prefix)) return route.abort()
    let file = path.slice(prefix.length)
    if (!file || file.endsWith('/')) file += 'index.html'
    const target = resolve('dist', file)
    if (!existsSync(target)) return route.abort()
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream'
    return route.fulfill({ contentType: mime, body: readFileSync(target) })
  })
}

const card = (panel, label) => panel.locator('.history-card').filter({ hasText: label })

test('history dialog refreshes the archived totals only when the live reading is higher', async ({ page }) => {
  let live = { views: '2500', visitors: '950' }, blocked = false
  await serveDist(page)
  await page.route(`${api}/**`, route => route.fulfill({ json: route.request().url().endsWith('/issues/1') ? { comments: 0 } : [] }))
  await page.route(production + 'visits.json', route => route.fulfill({ json: { status: 'pending', recentVisitors } }))
  await page.route('https://busuanzi.ibruce.info/**', route => blocked ? route.abort() : route.fulfill({
    contentType: 'text/javascript',
    body: `document.getElementById('busuanzi_value_site_pv').textContent='${live.views}';`
      + `document.getElementById('busuanzi_value_site_uv').textContent='${live.visitors}'`,
  }))
  const archive = JSON.parse(readFileSync('../data/rank-visit-archive.json', 'utf8'))
  const history = archive.historicalOverview
  const archivedDomain = history.combinedPageViews.domain.toLocaleString('zh-CN')
  const archivedVisitors = (archive.verifiedSnapshots.busuanziVisitorCount
    + history.umamiAfterSnapshot.domain.visitors).toLocaleString('zh-CN')
  await page.goto(production)
  const trigger = page.getByRole('button', { name: '历史访问统计' })
  const panel = page.getByRole('dialog', { name: '网站访问统计' })

  await trigger.click()
  await expect(panel).toBeVisible()
  await expect(card(panel, '同域名累计')).toContainText('2,500')
  await expect(card(panel, '总访客')).toContainText('950')
  await expect(panel.locator('.history-foot time')).toHaveCount(1)
  await expect(panel.locator('.history-foot')).toContainText('最近现读于')

  // A reset counter must never lower what readers already saw.
  live = { views: '30', visitors: '4' }
  await page.keyboard.press('Escape')
  await page.reload()
  await trigger.click()
  await expect(card(panel, '同域名累计')).toContainText(archivedDomain)
  await expect(card(panel, '总访客')).toContainText(archivedVisitors)

  // With no live reading at all the dialog keeps the archived截面 and labels it as such.
  blocked = true
  await page.keyboard.press('Escape')
  await page.reload()
  await trigger.click()
  await expect(card(panel, '同域名累计')).toContainText(archivedDomain)
  await expect(panel.locator('.history-foot')).toContainText('历史读数统计截至')
  expect(await panel.innerText()).not.toMatch(/不蒜子|Umami|估算/)
})
