type RecentWindow = { count: number; startAt: string; endAt: string }

type CumulativeSummary = { status: 'pending' } | {
  status: 'active'
  total: number
  updatedAt: string
}
export type VisitSummary = CumulativeSummary & {
  // Whole-domain total keeps growing from the legacy snapshot with Umami pageviews.
  domainTotal?: number
  domainUpdatedAt?: string
  recentVisitors?: RecentWindow
  recentViews?: RecentWindow
}

const recentWindowMs = 7 * 86_400_000
const isRecentWindow = (window?: RecentWindow) => !!window
  && Number.isSafeInteger(window.count) && window.count >= 0
  && Date.parse(window.endAt) - Date.parse(window.startAt) === recentWindowMs

const timeFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short',
})

export function beijingVisitTime(timestamp: string) {
  return timeFormat.format(new Date(timestamp)) + '（北京时间）'
}

let request: Promise<VisitSummary> | undefined

// The footer and the history dialog only trust the live counter on the published host.
export const productionOrigin = 'https://boluo-tangbao.github.io'
export const isProductionHost = () => location.origin === productionOrigin

export function loadVisitSummary() {
  request ??= fetch(import.meta.env.BASE_URL + 'visits.json', { cache: 'no-cache', signal: AbortSignal.timeout(12_000) })
    .then(async response => {
      if (!response.ok) throw new Error('访问汇总不可用')
      const summary: VisitSummary = await response.json()
      if (summary?.status !== 'pending' && (summary?.status !== 'active'
        || !Number.isSafeInteger(summary.total) || !Number.isFinite(Date.parse(summary.updatedAt)))) {
        throw new Error('访问汇总格式错误')
      }
      if (!Number.isSafeInteger(summary.domainTotal) || (summary.domainTotal ?? -1) < 0
        || !Number.isFinite(Date.parse(summary.domainUpdatedAt ?? ''))) {
        delete summary.domainTotal
        delete summary.domainUpdatedAt
      }
      // Recent visitors and views are published as one pair over one window.
      if (!isRecentWindow(summary.recentVisitors)) delete summary.recentVisitors
      if (!isRecentWindow(summary.recentViews)
        || summary.recentViews?.startAt !== summary.recentVisitors?.startAt
        || summary.recentViews?.endAt !== summary.recentVisitors?.endAt) delete summary.recentViews
      return summary
    })
    .catch(error => { request = undefined; throw error })
  return request
}

let legacyRequest: Promise<LegacyVisitCounts> | undefined

export type LegacyVisitCounts = { views?: string; visitors?: string }

// Only used by the history dialog to raise the archived visitor count.
export function loadLegacyVisitCounts() {
  legacyRequest ??= new Promise((resolve, reject) => {
    const slots = { views: countSlot('busuanzi_value_site_pv'), visitors: countSlot('busuanzi_value_site_uv') }
    const script = document.createElement('script')
    script.src = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js'
    script.async = true
    const digits = (value: string | null) => /^\d+$/.test(value ?? '') ? value as string : undefined
    const read = (): LegacyVisitCounts => ({ views: digits(slots.views.textContent), visitors: digits(slots.visitors.textContent) })
    let grace: ReturnType<typeof setTimeout> | undefined
    const done = (counts: LegacyVisitCounts) => {
      cleanup()
      resolve(counts)
    }
    const observer = new MutationObserver(() => {
      const counts = read()
      if (!counts.views && !counts.visitors) return
      // Either slot may fill first, so a short grace period lets the second write land.
      if (counts.views && counts.visitors) done(counts)
      else grace ||= setTimeout(() => { grace = undefined; done(read()) }, 1500)
    })
    function cleanup() {
      clearTimeout(grace)
      observer.disconnect()
      clearTimeout(timer)
      slots.views.remove()
      slots.visitors.remove()
      script.remove()
    }
    function fail() {
      cleanup()
      reject(new Error('同域名实时读数不可用'))
    }
    const timer = setTimeout(fail, 12_000)
    script.onerror = fail
    for (const slot of Object.values(slots)) observer.observe(slot, { childList: true, subtree: true, characterData: true })
    document.body.append(slots.views, slots.visitors)
    document.head.append(script)
  })
  return legacyRequest
}

function countSlot(id: string) {
  const value = document.createElement('span')
  value.id = id
  value.hidden = true
  return value
}
