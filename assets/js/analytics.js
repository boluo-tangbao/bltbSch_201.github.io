// @ts-check
export const analyticsOrigin = 'https://boluo-tangbao.github.io'
export const analyticsBase = '/bltbSch_201.github.io/'
export const umamiScriptUrl = 'https://cloud.umami.is/script.js'
export const umamiCollectorUrl = 'https://gateway.umami.is/api/send'
export const umamiWebsiteId = '10884460-4d7d-4b2d-85a3-0ae0d57a3bf5'
export const rankHomePath = analyticsBase + 'rank/'
export const rankHomeOpenEvent = 'rank_home_open'

/** @typedef {string | boolean | number} EventValue */
/** @typedef {ReadonlyMap<string, Readonly<Record<string, readonly EventValue[]>>>} EventRules */
/** @typedef {{ website: string, hostname: string, url: string, name?: string, data?: Record<string, EventValue> }} Payload */

// Register reviewed event names and exact, public values here as events are implemented.
/** @type {EventRules} */
const eventRules = new Map()

/** @param {EventRules} rules @param {unknown} name @param {unknown} properties */
export function filterAnalyticsEvent(rules, name, properties) {
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(name)) return
  const fields = rules.get(name)
  if (!fields) return
  /** @type {Record<string, EventValue>} */
  const data = {}
  if (properties && typeof properties === 'object' && !Array.isArray(properties)) {
    const inputs = /** @type {Record<string, unknown>} */ (properties)
    for (const [key, allowed] of Object.entries(fields)) {
      if (!Object.hasOwn(inputs, key)) continue
      const value = allowed.find(value => value === inputs[key])
      if (value !== undefined) data[key] = value
    }
  }
  return { name, ...(Object.keys(data).length ? { data } : {}) }
}

/** @param {HTMLScriptElement} entry */
function initialize(entry) {
  const page = entry.dataset.siteAnalytics
  if (!page?.startsWith(analyticsBase) || location.origin !== analyticsOrigin || window.siteAnalytics) return
  const hostname = new URL(analyticsOrigin).hostname
  const placeIds = new Set(entry.dataset.analyticsPlaces?.split(' ') ?? [])
  /** @type {{ track: (payload: Payload) => unknown } | undefined} */
  let sdk
  /** @type {string | undefined} */
  let lastPage

  function permitted() {
    const path = location.pathname.replace(/%[\da-f]{2}/gi, code => code.toUpperCase())
    if (path !== page && !(page?.endsWith('/') && path === page + 'index.html')) return false
    if ([navigator.doNotTrack, Reflect.get(navigator, 'msDoNotTrack'), Reflect.get(window, 'doNotTrack')]
      .some(value => value === '1' || value === 1 || value === 'yes')) return false
    if (navigator.globalPrivacyControl === true) return false
    try { return !localStorage.getItem('umami.disabled') } catch { return true }
  }

  function publicPath() {
    const id = location.hash.match(/^#\/place\/([a-z0-9-]+)(?:\?|$)/)?.[1]
    return id && placeIds.has(id) ? analyticsBase + 'rank/places/' + id + '/' : page
  }

  window.beforeSiteAnalyticsSend = (type, payload) => {
    if (type !== 'event' || !permitted()) return false
    if (payload?.name === rankHomeOpenEvent) {
      return page === rankHomePath && payload.url === rankHomePath
        ? { website: umamiWebsiteId, hostname, url: rankHomePath, name: rankHomeOpenEvent }
        : false
    }
    const url = publicPath()
    if (!url || payload?.url !== url) return false
    const clean = { website: umamiWebsiteId, hostname, url }
    if (payload.name === undefined) return clean
    const event = filterAnalyticsEvent(eventRules, payload.name, payload.data)
    return event ? { ...clean, ...event } : false
  }

  const isEnabled = () => !!sdk && permitted()
  /** @param {Payload} payload */
  function send(payload) {
    // A missing, blocked or failing SDK must never affect callers.
    try { void Promise.resolve(sdk?.track(payload)).catch(() => {}) } catch { /* Optional service. */ }
  }

  window.siteAnalytics = {
    isEnabled,
    track(name, properties) {
      if (!isEnabled()) return
      try {
        const url = publicPath()
        const event = filterAnalyticsEvent(eventRules, name, properties)
        if (url && event) send({ website: umamiWebsiteId, hostname, url, ...event })
      } catch { /* Optional service. */ }
    },
  }

  function trackPage() {
    const url = publicPath()
    if (!url || url === lastPage || !isEnabled()) return
    lastPage = url
    send({ website: umamiWebsiteId, hostname, url })
  }

  function loadTracker() {
    if (!permitted()) return
    const tracker = document.createElement('script')
    tracker.src = umamiScriptUrl
    tracker.async = true
    tracker.fetchPriority = 'low'
    tracker.referrerPolicy = 'no-referrer'
    Object.assign(tracker.dataset, {
      websiteId: umamiWebsiteId,
      hostUrl: new URL(umamiCollectorUrl).origin,
      domains: hostname,
      autoTrack: 'false',
      excludeSearch: 'true',
      excludeHash: 'true',
      doNotTrack: 'true',
      beforeSend: 'beforeSiteAnalyticsSend',
    })
    tracker.addEventListener('load', () => {
      if (typeof window.umami?.track !== 'function') return
      sdk = window.umami
      trackPage()
      // The SDK loads once per document. Route changes and restored documents only track pageviews.
      if (page === rankHomePath && isEnabled()) {
        send({ website: umamiWebsiteId, hostname, url: rankHomePath, name: rankHomeOpenEvent })
      }
      if (placeIds.size) {
        window.addEventListener('hashchange', trackPage)
        window.addEventListener('popstate', trackPage)
        window.addEventListener('site:analytics-navigation', trackPage)
      }
      window.addEventListener('pageshow', event => {
        if (event.persisted) {
          lastPage = undefined
          trackPage()
        }
      })
    }, { once: true })
    document.head.append(tracker)
  }
  loadTracker()
}

if (typeof document !== 'undefined') {
  const entry = document.querySelector('script[data-site-analytics]')
  if (entry instanceof HTMLScriptElement) initialize(entry)
}
