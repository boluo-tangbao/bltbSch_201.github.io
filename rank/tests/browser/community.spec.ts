import { test, expect } from '@playwright/test'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { resolve, extname } from 'node:path'
const base = 'http://127.0.0.1:4173/bltbSch_201.github.io/rank/'
const api = 'https://api.github.com/repos/boluo-tangbao/bltbSch_201.github.io'
mkdirSync('test-results/evidence', { recursive: true })

test('QA submission prepares a public GitHub suggestion, lists real API results, and fits mobile', async ({ page, context }) => {
  let failing = false
  await page.route(`${api}/issues?*`, route => route.fulfill({ status: failing ? 403 : 200, json: failing ? {} : [
    { number: 7, title: '<script>这是纯文本</script>', state: 'closed', created_at: '2026-09-19T00:00:00Z', user: { login: 'tester' } },
  ] }))
  await context.route('https://github.com/**', route => route.fulfill({ contentType: 'text/html', body: '<h1>GitHub test destination</h1>' }))
  await page.goto(base + 'qa/')
  await expect(page.getByRole('link', { name: '<script>这是纯文本</script>' })).toBeVisible()
  await expect(page.getByText('已关闭', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '前往 GitHub 提交' })).toBeDisabled()
  await page.getByLabel('建议类型').selectOption('推荐店铺')
  await page.getByLabel('一句话说明').fill('杭州的一家小店')
  await page.getByLabel('详细描述').fill('店名 & 街道\n中文推荐')
  const popupPromise = context.waitForEvent('page')
  await page.getByRole('button', { name: '前往 GitHub 提交' }).click()
  const popup = await popupPromise; await popup.waitForLoadState()
  const url = new URL(popup.url())
  expect(url.pathname).toBe('/boluo-tangbao/bltbSch_201.github.io/issues/new')
  expect(url.searchParams.has('labels')).toBe(false)
  expect(url.searchParams.get('template')).toBe('rank-feedback.md')
  expect(url.searchParams.get('title')).toBe('[推荐店铺] 杭州的一家小店')
  expect(url.searchParams.get('body')).toContain('店名 & 街道\n中文推荐')
  await popup.close()
  for (const width of [1440, 768, 375]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `test-results/evidence/qa-${width}.png`, fullPage: true })
  }
  failing = true; await page.getByRole('button', { name: '刷新建议' }).click()
  await expect(page.getByRole('alert')).toContainText('访问较频繁')
  failing = false; await page.getByRole('button', { name: '刷新建议' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.visit-counter')).toContainText('总浏览')
})

test('bottom guestbook supports direct link, latest-first pages, empty state and retry', async ({ page }) => {
  let failing = false, empty = false
  await page.route(`${api}/issues/1`, route => route.fulfill({ json: { comments: empty ? 0 : 31 } }))
  await page.route(`${api}/issues/1/comments?*`, route => {
    const older = new URL(route.request().url()).searchParams.get('page') === '1'
    return route.fulfill({ status: failing ? 500 : 200, json: empty || failing ? [] : [
      { id: older ? 1 : 31, body_text: older ? '更早的留言' : '<img onerror="alert(1)">保持纯文本', created_at: '2026-09-19T00:00:00Z', user: { login: 'visitor' } },
    ] })
  })
  await page.goto(base + '#guestbook')
  await expect(page.getByRole('heading', { name: '路过，留句话' })).toBeInViewport()
  await expect(page.locator('.comment-list li')).toHaveCount(1)
  await expect(page.locator('.comment-list img')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '使用 GitHub 留言' })).toHaveAttribute('href', 'https://github.com/boluo-tangbao/bltbSch_201.github.io/issues/1#new_comment_field')
  await page.getByRole('button', { name: '加载更早的留言' }).click()
  await expect(page.locator('.comment-list li')).toHaveCount(2)
  await expect(page.locator('.comment-list li').last()).toContainText('更早的留言')
  failing = true; await page.getByRole('button', { name: '刷新留言' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  failing = false; empty = true; await page.getByRole('button', { name: '刷新留言' }).click()
  await expect(page.getByText('还没有留言，第一句话留给你。')).toBeVisible()
  await page.setViewportSize({ width: 375, height: 900 })
  await page.locator('#guestbook').screenshot({ path: 'test-results/evidence/guestbook-mobile.png' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('production footer shows a single browsing total and opens the history dialog', async ({ page }) => {
  const production = 'https://boluo-tangbao.github.io/bltbSch_201.github.io/rank/'
  const prefix = new URL(production).pathname
  await page.route('https://boluo-tangbao.github.io/**', route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname)
    if (!path.startsWith(prefix)) return route.abort()
    let file = path.slice(prefix.length)
    if (!file || file.endsWith('/')) file += 'index.html'
    const target = resolve('dist', file)
    if (!existsSync(target)) return route.abort()
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream'
    return route.fulfill({ contentType: mime, body: readFileSync(target) })
  })
  await page.route(`${api}/**`, route => route.fulfill({ json: route.request().url().endsWith('/issues/1') ? { comments: 0 } : [] }))
  let calls = 0, sealed
  const recentVisitors = { count: 26, startAt: '2026-11-25T00:11:00Z', endAt: '2026-12-02T00:11:00Z' }
  const recentViews = { count: 210, startAt: recentVisitors.startAt, endAt: recentVisitors.endAt }
  const archive = JSON.parse(readFileSync('../data/rank-visit-archive.json', 'utf8'))
  const history = archive.historicalOverview
  const archivedViews = history.combinedPageViews.domain.toLocaleString('zh-CN')
  await page.route(production + 'visits.json', route => route.fulfill({ json: sealed ? {
    status: 'active', total: sealed.total, updatedAt: '2026-12-02T00:23:00Z',
    domainTotal: sealed.domainTotal, domainUpdatedAt: '2026-12-02T00:23:00Z', recentVisitors, recentViews,
  } : {
    status: 'pending', domainTotal: history.combinedPageViews.domain,
    domainUpdatedAt: '2026-12-03T06:43:34Z', recentVisitors, recentViews,
  } }))
  await page.route('https://busuanzi.ibruce.info/**', route => {
    calls++
    return route.fulfill({ contentType: 'text/javascript', body: `
      document.getElementById('busuanzi_value_site_pv').textContent='1'
      document.getElementById('busuanzi_value_site_uv').textContent='1'
    ` })
  })
  await page.goto(production)
  const footerCounter = page.locator('.visit-counter')
  await expect(footerCounter.getByRole('status')).toContainText(`总浏览 ${archivedViews} 次`)
  await expect(footerCounter).not.toContainText('近 7 天')
  await expect(footerCounter.locator('time')).toHaveAttribute('datetime', recentVisitors.endAt)
  // The whole-domain total now comes from the published summary, so the footer never loads the old counter.
  expect(calls).toBe(0)
  const historyTrigger = page.getByRole('button', { name: '历史访问统计' })
  const panel = page.getByRole('dialog', { name: '网站访问统计' })
  await expect(panel).toHaveCount(0)
  await historyTrigger.click()
  await expect(panel).toBeVisible()
  // Readers get five plain totals: no counters, no per-source split.
  await expect(panel).toContainText(history.combinedPageViews.domain.toLocaleString('zh-CN'))
  await expect(panel).toContainText(history.combinedPageViews.rankHome.toLocaleString('zh-CN'))
  await expect(panel).toContainText((archive.verifiedSnapshots.busuanziVisitorCount
    + history.umamiAfterSnapshot.domain.visitors).toLocaleString('zh-CN'))
  await expect(panel.locator('.history-card').filter({ hasText: '近7天访客' })).toContainText('26')
  // The recent pageview reading is collected but not shown to readers yet.
  await expect(panel.locator('.history-card')).toHaveCount(4)
  await expect(panel).not.toContainText('近7天浏览')
  expect(await panel.innerText()).not.toMatch(/不蒜子|Umami|估算/)
  await page.setViewportSize({ width: 375, height: 740 })
  expect(await panel.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/evidence/visit-history-375.png' })
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(historyTrigger).toBeFocused()
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 740 })
    expect(await footerCounter.evaluate(node => {
      const readout = node.querySelector('.visit-readout')!
      const [count, cutoff] = Array.from(readout.children, child => child.getBoundingClientRect())
      const button = node.querySelector('button')!.getBoundingClientRect()
      return count.bottom <= cutoff.top + 1 && readout.getBoundingClientRect().right <= button.left &&
        count.top < button.bottom && cutoff.bottom > button.top &&
        node.scrollWidth <= node.clientWidth
    })).toBe(true)
  }
  await page.setViewportSize({ width: 1440, height: 1100 })
  // The published whole-domain total keeps growing after the legacy counter retired.
  sealed = { domainTotal: 2480, total: 848 }
  await page.reload()
  await expect(footerCounter.getByRole('status')).toContainText('总浏览 2,480 次')
  await historyTrigger.click()
  await expect(panel).toBeVisible()
  await expect(panel.locator('.history-card').filter({ hasText: '全站累计' })).toContainText('2,480')
  await expect(panel.locator('.history-card').filter({ hasText: '首页累计' })).toContainText('848')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1440, height: 1100 })
  await page.goto(production + 'qa/#visit-history')
  await page.reload()
  await expect(footerCounter.getByRole('status')).toContainText('总浏览 2,480 次')
  await expect(page.locator('#visit-history')).toContainText('每次完整打开或刷新榜单首页记一次')
  await expect(page.locator('#visit-history')).toContainText('总访客是历史上到过的朋友数')
  await expect(page.locator('#visit-history')).not.toContainText(/不蒜子|Umami|估算/)
  await expect(page.locator('script[src*="busuanzi"]')).toHaveCount(0)
})
