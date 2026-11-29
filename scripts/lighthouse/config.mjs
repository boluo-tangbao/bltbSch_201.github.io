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
// Populate online budgets separately once the scheduled runs establish a baseline.
export const transferBudgets = {
  local: {
    '': {
      mobile: { total: 832, images: 640, js: 64, css: 72, requests: 30 },
      desktop: { total: 2240, images: 2112, js: 64, css: 72, requests: 40 },
    },
    'rank/': {
      mobile: { total: 1344, images: 320, js: 736, css: 168, requests: 60 },
      desktop: { total: 1216, images: 192, js: 736, css: 168, requests: 65 },
    },
    'rank/guide/': {
      mobile: { total: 1024, images: 128, js: 688, css: 144, requests: 40 },
      desktop: { total: 1152, images: 192, js: 688, css: 144, requests: 40 },
    },
    'rank/cities/': {
      mobile: { total: 64, images: 64, js: 32, css: 24, requests: 10 },
      desktop: { total: 64, images: 64, js: 32, css: 24, requests: 15 },
    },
    'activities.html': {
      mobile: { total: 640, images: 320, js: 64, css: 56, requests: 30 },
      desktop: { total: 704, images: 384, js: 64, css: 56, requests: 35 },
    },
    'culture.html': {
      mobile: { total: 256, images: 128, js: 64, css: 56, requests: 25 },
      desktop: { total: 256, images: 128, js: 64, css: 56, requests: 25 },
    },
    'anime.html': {
      mobile: { total: 384, images: 256, js: 64, css: 56, requests: 25 },
      desktop: { total: 384, images: 256, js: 64, css: 56, requests: 30 },
    },
    'travel.html': {
      mobile: { total: 576, images: 448, js: 48, css: 64, requests: 25 },
      desktop: { total: 448, images: 320, js: 48, css: 64, requests: 30 },
    },
    'guangzhou-travel.html': {
      mobile: { total: 576, images: 576, js: 32, css: 24, requests: 15 },
      desktop: { total: 320, images: 320, js: 32, css: 24, requests: 15 },
    },
    'japan-travel.html': {
      mobile: { total: 256, images: 64, js: 96, css: 56, requests: 20 },
      desktop: { total: 256, images: 64, js: 96, css: 56, requests: 25 },
    },
  },
  online: {},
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
