import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { previewServer, previewBase } from './preview-site.mjs'
import { analyticsBase, analyticsOrigin, filterAnalyticsEvent, rankHomeOpenEvent, rankHomePath, umamiCollectorUrl, umamiScriptUrl, umamiWebsiteId } from '../assets/js/analytics.js'
import { analytics } from '../rank/src/utils/analytics.ts'

const require = createRequire(new URL('../rank/package.json', import.meta.url))
const { chromium, expect } = require('@playwright/test')
const hostname = new URL(analyticsOrigin).hostname
const site = analyticsOrigin + analyticsBase
const marker = 'private-test-value_937'
const slowImageUrl = site + 'analytics-test-pending.png'
const trackerFile = process.env.UMAMI_TRACKER_FILE
const tracker = trackerFile ? readFileSync(trackerFile, 'utf8') : `
  const script = document.currentScript;
  if (script.dataset.autoTrack !== 'false') throw Error('Unexpected auto-tracking');
  const send = async (type, input) => {
    const payload = window[script.dataset.beforeSend](type, {
      title: document.title, referrer: document.referrer, ...input
    });
    if (!payload) return;
    await fetch(script.dataset.hostUrl + '/api/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, payload })
    });
  };
  window.umami = { track: value => send('event', value), identify: value => send('identify', value) };
`

const schema = new Map([['sample_event', { mode: ['map', 'list'], count: [0, 1] }]])
assert.equal(analytics.isEnabled(), false)
assert.doesNotThrow(() => analytics.track('sample_event', { mode: 'map' }))
assert.equal(filterAnalyticsEvent(schema, 'unknown_event', {}), undefined)
assert.equal(filterAnalyticsEvent(schema, 'bad event', {}), undefined)
assert.deepEqual(filterAnalyticsEvent(schema, 'sample_event', {
  mode: 'map', count: 0, token: marker, nested: { address: marker },
}), { name: 'sample_event', data: { mode: 'map', count: 0 } })
assert.deepEqual(filterAnalyticsEvent(schema, 'sample_event', { mode: marker, count: '1' }), { name: 'sample_event' })

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
})
const server = await previewServer(0)
const local = `http://127.0.0.1:${server.address().port}`
const context = await browser.newContext({ serviceWorkers: 'block' })
const pageviews = [], rankOpens = [], collectionHeaders = [], sdkRequests = []
const { promise: slowImage, resolve: releaseSlowImage } = Promise.withResolvers()
const pendingRoutes = new Set()
let abortTracker = false
let finishing = false
try {
  async function handleRoute(route) {
    const request = route.request()
    const url = new URL(request.url())
    if (url.href === umamiScriptUrl) {
      sdkRequests.push(await request.allHeaders())
      return abortTracker ? route.abort() : route.fulfill({ contentType: 'text/javascript', body: tracker })
    }
    if (url.href === umamiCollectorUrl && request.method() === 'POST') {
      const body = request.postDataJSON()
      if (body.payload?.name === rankHomeOpenEvent) rankOpens.push(body)
      else pageviews.push(body)
      collectionHeaders.push(await request.allHeaders())
      return route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    if (url.href === slowImageUrl) {
      await slowImage
      return route.fulfill({ status: 204 })
    }
    if (url.origin === local) return route.continue()
    if ([analyticsOrigin, 'https://preview.example'].includes(url.origin)) {
      const path = url.pathname.replace(/^\/preview\//, analyticsBase)
      if (!path.startsWith(analyticsBase)) return route.abort()
      const response = await route.fetch({ url: local + previewBase + path.slice(analyticsBase.length) + url.search })
      if (url.origin === analyticsOrigin && path === analyticsBase + 'index.html' && url.searchParams.get('utm_source') === marker) {
        const html = await response.text()
        return route.fulfill({ response, body: html.replace('</body>', `<img src="${slowImageUrl}" alt=""></body>`) })
      }
      return route.fulfill({ response })
    }
    return route.abort()
  }
  await context.route('**/*', route => {
    if (finishing) return route.abort()
    const handling = handleRoute(route)
    pendingRoutes.add(handling)
    return handling.finally(() => pendingRoutes.delete(handling))
  })
  const page = await context.newPage()
  const assertViews = paths => expect.poll(() => pageviews).toEqual(paths.map(path => ({
    type: 'event', payload: { website: umamiWebsiteId, hostname, url: analyticsBase + path },
  })))
  const assertOpens = count => expect.poll(() => rankOpens).toEqual(Array.from({ length: count }, () => ({
    type: 'event', payload: { website: umamiWebsiteId, hostname, url: rankHomePath, name: rankHomeOpenEvent },
  })))

  try {
    await page.goto(site + 'index.html?utm_source=' + marker + '#' + marker, {
      referer: site + 'private/' + marker + '?key=' + marker,
      waitUntil: 'domcontentloaded',
    })
    await assertViews([''])
    assert.notEqual(await page.evaluate(() => document.readyState), 'complete')
  } finally {
    releaseSlowImage()
  }
  await expect(page.locator(`script[src="${umamiScriptUrl}"]`)).toHaveCount(1)
  await page.goto(site + 'activities.html')
  await expect(page.locator('.event-card').first()).toBeVisible()
  await assertViews(['', 'activities.html'])
  await page.goto(site + 'rank/cities/')
  await assertViews(['', 'activities.html', 'rank/cities/'])
  await page.goto(site + 'rank/')
  const card = page.locator('.place-card .card-link').first()
  const id = (await card.getAttribute('href')).match(/#\/place\/([a-z0-9-]+)/)[1]
  const place = `rank/places/${id}/`
  const paths = ['', 'activities.html', 'rank/cities/', 'rank/']
  await assertViews(paths)
  await assertOpens(1)
  const tripEntry = page.locator('.trip-entry-toggle')
  if (await tripEntry.isVisible() && await tripEntry.getAttribute('aria-expanded') === 'false') await tripEntry.click()
  await page.getByRole('button', { name: '本机行程', exact: true }).click()
  const archive = page.getByRole('dialog', { name: '本机保存的行程' })
  await archive.getByLabel('设置独立口令（12—128个字符）', { exact: true }).fill(marker)
  // Exercise the actual SDK with the archive open and deliberately polluted fields.
  await page.evaluate(({ publicUrl, secret }) => window.umami.track({
    url: publicUrl, title: secret, referrer: secret, data: { password: secret },
  }), { publicUrl: analyticsBase + 'rank/', secret: marker })
  paths.push('rank/')
  await assertViews(paths)
  await archive.getByRole('button', { name: '关闭本机行程', exact: true }).click()
  await card.click()
  paths.push(place)
  await assertViews(paths)
  await page.evaluate(secret => {
    document.title = secret
    localStorage.setItem('tangbao-trip-archive-encrypted-v1', secret)
    history.replaceState(history.state, '', '?search=' + secret + location.hash + '?find=' + secret)
    window.dispatchEvent(new Event('site:analytics-navigation'))
    window.siteAnalytics.track('unregistered_event', { address: secret, password: secret })
    window.siteAnalytics.track('rank_home_open', { address: secret })
    void window.umami.track({ url: location.href, title: secret, referrer: secret })
    void window.umami.identify(secret)
  }, marker)
  await page.goBack()
  paths.push('rank/')
  await assertViews(paths)
  await assertOpens(1)
  await page.goto(site + 'rank/guide/#/place/' + id + '?find=' + marker)
  paths.push(place)
  await assertViews(paths)
  await page.evaluate(() => { location.hash = '#/' })
  paths.push('rank/guide/')
  await assertViews(paths)
  await assertOpens(1)
  await page.goto(site + 'rank/?search=' + marker + '#/place/' + id + '?find=' + marker)
  paths.push(place)
  await assertViews(paths)
  await assertOpens(2)
  await page.reload()
  paths.push(place)
  await assertViews(paths)
  await assertOpens(3)
  await page.evaluate(() => { location.hash = '#/' })
  paths.push('rank/')
  await assertViews(paths)
  await page.getByRole('searchbox').fill(marker)
  await assertOpens(3)
  await page.getByRole('searchbox').fill('')
  await page.evaluate(async () => {
    const app = document.querySelector('#app')
    const entry = [...document.scripts].find(script => script.type === 'module' && script.src.includes('/rank/assets/main-'))
    app.__vue_app__.unmount()
    await import(entry.src + '?remount=1')
  })
  await expect(page.getByRole('searchbox')).toBeVisible()
  await assertOpens(3)
  await page.goto(site + 'japan-travel.html?q=' + marker + '#record/' + marker)
  paths.push('japan-travel.html')
  await assertViews(paths)
  await assertOpens(3)
  await expect(page.locator('script[data-site-analytics]')).toHaveCount(1)

  const requestsBeforeExclusions = sdkRequests.length
  for (const url of [
    site + 'rank/route/#v1.' + marker,
    site + 'pilgrimage.html?demo=1',
    local + previewBase,
    'https://preview.example' + analyticsBase,
    analyticsOrigin + '/preview/',
  ]) {
    await page.goto(url)
    assert.equal(await page.evaluate(() => Boolean(window.umami)), false, url)
  }
  await page.goto(site + 'privacy.html')
  await page.getByRole('button', { name: '退出统计', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('已退出')
  await page.goto(site + 'travel.html')
  await expect.poll(() => page.evaluate(() => window.siteAnalytics?.isEnabled())).toBe(false)
  assert.equal(sdkRequests.length, requestsBeforeExclusions)
  await page.goto(site + 'privacy.html')
  await page.getByRole('button', { name: '恢复统计', exact: true }).click()
  abortTracker = true
  await page.goto(site + 'rank/')
  await expect(page.locator('.place-card .card-link').first()).toBeVisible()
  await expect.poll(() => sdkRequests.length).toBe(requestsBeforeExclusions + 1)
  assert.equal(await page.evaluate(() => {
    window.siteAnalytics.track('unregistered_event', {})
    return window.siteAnalytics.isEnabled()
  }), false)
  assert.equal(sdkRequests.length, requestsBeforeExclusions + 1)
  await assertViews(paths)
  await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' }))
  await page.goto(site + 'travel.html')
  await expect.poll(() => page.evaluate(() => window.siteAnalytics?.isEnabled())).toBe(false)
  assert.equal(sdkRequests.length, requestsBeforeExclusions + 1)
  for (const headers of sdkRequests) assert.equal(headers.referer, undefined)
  for (const headers of collectionHeaders) {
    assert.ok(!headers.referer || headers.referer === analyticsOrigin + '/', JSON.stringify(headers))
  }
  await assertOpens(3)
  assert.ok(!JSON.stringify([pageviews, rankOpens]).includes(marker))
} finally {
  try {
    // Keep interception active while existing requests finish and abort new ones.
    finishing = true
    await Promise.all(pendingRoutes)
  } finally {
    try {
      await browser.close()
    } finally {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    }
  }
}
console.log(`Umami 检查通过：${pageviews.length} 个页面浏览、${rankOpens.length} 个首页打开事件，收集请求均已拦截。SDK：${trackerFile ? 'Umami Cloud 实际脚本' : '接口模拟'}。`)
