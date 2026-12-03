type RecentVisitors = { count: number; startAt: string; endAt: string }

type CumulativeSummary = { status: 'pending' } | {
  status: 'active'
  total: number
  updatedAt: string
}
export type VisitSummary = CumulativeSummary & { recentVisitors?: RecentVisitors }

const timeFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short',
})

export function beijingVisitTime(timestamp: string) {
  return timeFormat.format(new Date(timestamp)) + '（北京时间）'
}

let request: Promise<VisitSummary> | undefined

export function loadVisitSummary() {
  request ??= fetch(import.meta.env.BASE_URL + 'visits.json', { cache: 'no-cache', signal: AbortSignal.timeout(12_000) })
    .then(async response => {
      if (!response.ok) throw new Error('访问汇总不可用')
      const summary: VisitSummary = await response.json()
      if (summary?.status !== 'pending' && (summary?.status !== 'active'
        || !Number.isSafeInteger(summary.total) || !Number.isFinite(Date.parse(summary.updatedAt)))) {
        throw new Error('访问汇总格式错误')
      }
      const recent = summary.recentVisitors
      if (recent && (!Number.isSafeInteger(recent.count) || recent.count < 0
        || Date.parse(recent.endAt) - Date.parse(recent.startAt) !== 7 * 86_400_000)) {
        delete summary.recentVisitors
      }
      return summary
    })
    .catch(error => { request = undefined; throw error })
  return request
}

let legacyRequest: Promise<string> | undefined

// Only used while the published summary says the handoff is pending.
export function loadLegacyVisitCount() {
  legacyRequest ??= new Promise((resolve, reject) => {
    const value = document.createElement('span')
    value.id = 'busuanzi_value_site_pv'
    value.hidden = true
    const script = document.createElement('script')
    script.src = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js'
    script.async = true
    const observer = new MutationObserver(() => {
      if (/^\d+$/.test(value.textContent)) {
        cleanup()
        resolve(value.textContent)
      }
    })
    function cleanup() {
      observer.disconnect()
      clearTimeout(timer)
      value.remove()
      script.remove()
    }
    function fail() {
      cleanup()
      reject(new Error('不蒜子统计不可用'))
    }
    const timer = setTimeout(fail, 12_000)
    script.onerror = fail
    observer.observe(value, { childList: true, subtree: true, characterData: true })
    document.body.append(value)
    document.head.append(script)
  })
  return legacyRequest
}
