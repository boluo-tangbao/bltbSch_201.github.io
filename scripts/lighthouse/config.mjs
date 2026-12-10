import { fileURLToPath } from 'node:url'
import { umamiCollectorUrl } from '../../assets/js/analytics.js'

export const pages = [
  { name: '首页', path: '' },
  { name: '逛店榜单', path: 'rank/' },
  { name: '商圈地图', path: 'rank/guide/' },
  { name: '城市指南', path: 'rank/cities/' },
  { name: '活动记录', path: 'activities.html' },
  { name: '文体生活', path: 'culture.html' },
  { name: '二次元', path: 'anime.html' },
  { name: '旅行', path: 'travel.html' },
  { name: '广州旅行手记', path: 'guangzhou-travel.html' },
  { name: '日本旅行', path: 'japan-travel.html' },
]

export const devices = [
  { name: '移动端', id: 'mobile' },
  { name: '桌面端', id: 'desktop' },
]

export const numberOfRuns = 3

// KiB on the wire in the local preview, with headroom above measured medians.
// The preview server gzips text assets the way Pages does, so these are compressed bytes.
// Populate online budgets separately once the scheduled runs establish a baseline.
export const transferBudgets = {
  local: {
    '': {
      mobile: { total: 848, images: 792, js: 24, css: 24, requests: 40 },
      desktop: { total: 2120, images: 2072, js: 24, css: 24, requests: 40 },
    },
    'rank/': {
      mobile: { total: 304, images: 92, js: 124, css: 40, requests: 42 },
      desktop: { total: 304, images: 96, js: 124, css: 40, requests: 48 },
    },
    'rank/guide/': {
      mobile: { total: 368, images: 88, js: 152, css: 32, requests: 35 },
      desktop: { total: 424, images: 136, js: 152, css: 32, requests: 35 },
    },
    'rank/cities/': {
      mobile: { total: 64, images: 32, js: 16, css: 16, requests: 15 },
      desktop: { total: 64, images: 32, js: 16, css: 16, requests: 15 },
    },
    'activities.html': {
      mobile: { total: 664, images: 592, js: 32, css: 16, requests: 40 },
      desktop: { total: 840, images: 776, js: 32, css: 16, requests: 50 },
    },
    'culture.html': {
      mobile: { total: 160, images: 112, js: 24, css: 16, requests: 25 },
      desktop: { total: 160, images: 112, js: 24, css: 16, requests: 30 },
    },
    'anime.html': {
      mobile: { total: 280, images: 232, js: 24, css: 16, requests: 25 },
      desktop: { total: 280, images: 232, js: 24, css: 16, requests: 30 },
    },
    'travel.html': {
      mobile: { total: 592, images: 544, js: 24, css: 24, requests: 25 },
      desktop: { total: 352, images: 312, js: 24, css: 24, requests: 30 },
    },
    'guangzhou-travel.html': {
      mobile: { total: 352, images: 320, js: 16, css: 16, requests: 15 },
      desktop: { total: 256, images: 240, js: 16, css: 16, requests: 15 },
    },
    'japan-travel.html': {
      mobile: { total: 104, images: 32, js: 40, css: 16, requests: 25 },
      desktop: { total: 104, images: 32, js: 40, css: 16, requests: 25 },
    },
  },
  // Filled from the first complete Actions `online` run (2026-12-08, run 48011647582, Chrome 158,
  // deployed commit a7d8436): medians of 3 runs per page and device with the same 25% headroom.
  online: {
    '': {
      mobile: { total: 848, images: 792, js: 32, css: 24, requests: 40 },
      desktop: { total: 2128, images: 2072, js: 32, css: 24, requests: 40 },
    },
    'rank/': {
      mobile: { total: 312, images: 96, js: 136, css: 40, requests: 50 },
      desktop: { total: 312, images: 96, js: 136, css: 40, requests: 55 },
    },
    'rank/guide/': {
      mobile: { total: 352, images: 88, js: 176, css: 32, requests: 40 },
      desktop: { total: 352, images: 88, js: 176, css: 32, requests: 40 },
    },
    'rank/cities/': {
      mobile: { total: 72, images: 8, js: 24, css: 8, requests: 15 },
      desktop: { total: 72, images: 8, js: 24, css: 16, requests: 15 },
    },
    'activities.html': {
      mobile: { total: 800, images: 672, js: 32, css: 16, requests: 45 },
      desktop: { total: 912, images: 776, js: 32, css: 16, requests: 50 },
    },
    'culture.html': {
      mobile: { total: 224, images: 112, js: 32, css: 16, requests: 30 },
      desktop: { total: 224, images: 112, js: 32, css: 16, requests: 30 },
    },
    'anime.html': {
      mobile: { total: 280, images: 232, js: 32, css: 16, requests: 30 },
      desktop: { total: 384, images: 232, js: 32, css: 16, requests: 30 },
    },
    'travel.html': {
      mobile: { total: 592, images: 544, js: 32, css: 24, requests: 30 },
      desktop: { total: 360, images: 304, js: 32, css: 24, requests: 30 },
    },
    'guangzhou-travel.html': {
      mobile: { total: 392, images: 368, js: 24, css: 8, requests: 15 },
      desktop: { total: 288, images: 264, js: 24, css: 8, requests: 20 },
    },
    'japan-travel.html': {
      mobile: { total: 152, images: 8, js: 40, css: 16, requests: 25 },
      desktop: { total: 128, images: 8, js: 40, css: 24, requests: 25 },
    },
  },
}

export const resourceMetrics = [
  { key: 'total', label: '总传输', type: 'total' },
  { key: 'images', label: '图片', type: 'image' },
  { key: 'js', label: 'JS', type: 'script' },
  { key: 'css', label: 'CSS', type: 'stylesheet' },
  { key: 'requests', label: '请求数', type: 'total' },
]

export const regression = {
  minBaselines: 2,
  window: 3,
  thresholds: {
    lcp: { relative: 0.20, absolute: 500 },
    performance: { absolute: 5, direction: -1 },
    total: { relative: 0.20 },
    cls: { absolute: 0.05 },
    tbt: { relative: 0.25, absolute: 75 },
  },
}

export const metrics = [
  {
    key: 'performance', id: 'categories:performance', label: 'Performance', assertion: 'minScore', target: 0.9,
    format: String,
  },
  {
    key: 'lcp', id: 'largest-contentful-paint', label: 'LCP', assertion: 'maxNumericValue', target: 2500,
    format: value => (value / 1000).toFixed(2) + ' s',
  },
  {
    key: 'fcp', id: 'first-contentful-paint', label: 'FCP', assertion: 'maxNumericValue', target: 1800,
    format: value => (value / 1000).toFixed(2) + ' s',
  },
  {
    key: 'cls', id: 'cumulative-layout-shift', label: 'CLS', assertion: 'maxNumericValue', target: 0.1,
    format: value => value.toFixed(3),
  },
  {
    key: 'tbt', id: 'total-blocking-time', label: 'TBT', assertion: 'maxNumericValue', target: 200,
    format: value => value.toFixed(1) + ' ms',
  },
  {
    key: 'si', id: 'speed-index', label: 'SI', assertion: 'maxNumericValue', target: 3400,
    format: value => (value / 1000).toFixed(2) + ' s',
  },
]

export function lighthouseConfig(urls, mode = 'local') {
  const settings = {
    onlyCategories: ['performance'],
    locale: 'en-US',
    configPath: fileURLToPath(new URL('./lighthouse-settings.mjs', import.meta.url)),
    ...(mode === 'local' ? {
      chromeFlags: '--no-proxy-server --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"',
    } : {
      // Keep the production tracker in the audit, but discard real collection.
      blockedUrlPatterns: [umamiCollectorUrl + '*'],
    }),
  }
  return {
    ci: {
      collect: {
        url: urls,
        numberOfRuns,
        settings,
      },
      assert: {
        includePassedAssertions: true,
        assertions: Object.fromEntries(metrics.map(({ id, assertion, target }) => [
          id, ['warn', { [assertion]: target, aggregationMethod: 'median' }],
        ])),
      },
    },
  }
}
