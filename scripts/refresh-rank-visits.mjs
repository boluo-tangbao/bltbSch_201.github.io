import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { analyticsOrigin, rankHomeOpenEvent, rankHomePath, umamiWebsiteId } from '../assets/js/analytics.js'

const dayMs = 86_400_000
const recentWindowMs = 7 * dayMs
const offset = 8 * 3_600_000
const timezone = 'Asia/Shanghai'
const dayName = instant => new Date(instant + offset).toISOString().slice(0, 10)
const midnight = day => Date.parse(day + 'T00:00:00+08:00')
const total = days => Object.values(days).reduce((sum, count) => sum + (count ?? 0), 0)
const positiveInteger = value => Number.isSafeInteger(value) && value > 0
const hasSource = value => typeof value === 'string' && value.trim().length > 0

function beijingTime(value) {
  const instant = Date.parse(value)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/.test(value)
    || !Number.isFinite(instant) || new Date(instant + offset).toISOString().slice(0, 19) !== value.slice(0, 19)) {
    throw new Error('时间须使用精确到秒的北京时间 ISO 格式（+08:00）')
  }
  return instant
}

export function validateHandoff(handoff) {
  if (!handoff) throw new Error('请先封存不蒜子首页读数及 Umami 验证依据')
  const { at, scope, old, verified } = handoff
  // `page_pv` seals the legacy counter directly; `combined_views` seals the archive total when the
  // event stream only started after the old snapshot.
  if (scope !== rankHomePath || !['page_pv', 'combined_views'].includes(old?.metric) || !positiveInteger(old.count)
    || !hasSource(old.source) || !hasSource(old.scopeEvidence)
    || !hasSource(verified?.source) || !positiveInteger(verified.count)) {
    throw new Error('交接必须记录首页 page_pv 或 combined_views、范围依据与已验证的 Umami 事件数')
  }
  if (!(beijingTime(verified.from) < beijingTime(verified.through) && beijingTime(verified.through) <= beijingTime(at))) {
    throw new Error('Umami 验证区间须在交接时刻之前结束')
  }
}

function checkSealedHandoff(handoff, previous) {
  validateHandoff(handoff)
  if (previous.status === 'active' && JSON.stringify(previous.handoff) !== JSON.stringify(handoff)) {
    throw new Error('已封存的交接记录发生变化')
  }
}

const recentKeys = ['recentVisitors', 'recentViews']

export function validateManualReports(reports, handoff, now = Date.now()) {
  if (!reports || typeof reports !== 'object' || Array.isArray(reports)
    || Object.keys(reports).some(key => !recentKeys.includes(key) && key !== 'postHandoffOpens')) {
    throw new Error('manualUmamiReports 须包含近 7 天访客、近 7 天浏览或交接后打开读数')
  }
  // Both recent readings come from one dashboard reading, so they must share one window.
  if (reports.recentVisitors && reports.recentViews
    && (reports.recentVisitors.startAt !== reports.recentViews.startAt || reports.recentVisitors.endAt !== reports.recentViews.endAt)) {
    throw new Error('近 7 天访客与近 7 天浏览须来自同一次连续七天的查询区间')
  }
  for (const [key, report] of Object.entries(reports)) {
    if (report === null) continue
    if (!Number.isSafeInteger(report?.count) || report.count < 0 || !hasSource(report.source)) {
      throw new Error(`${key} 须填写非负整数读数和可核对的来源`)
    }
    const start = beijingTime(report.startAt), end = beijingTime(report.endAt)
    if (end <= start || end > now) throw new Error(`${key} 查询区间无效或包含未来时间`)
    if (recentKeys.includes(key) && end - start !== recentWindowMs) {
      throw new Error('近 7 天访客与近 7 天浏览须使用连续 7 天的同一次查询')
    }
    if (key === 'postHandoffOpens') {
      validateHandoff(handoff)
      if (report.startAt !== handoff.at) throw new Error('首页打开读数须从已封存的交接时刻起算')
    }
  }
}

export function refreshManualVisitSummary({ handoff, previous, reports, now }) {
  validateManualReports(reports, handoff, now)
  if (previous.status === 'active' || reports.postHandoffOpens) checkSealedHandoff(handoff, previous)
  let summary = previous
  const opens = reports.postHandoffOpens
  if (opens && (previous.status !== 'active' || beijingTime(opens.endAt) > Date.parse(previous.updatedAt))) {
    if (opens.count < (previous.umamiOpens ?? 0)) throw new Error('首页打开累计比上次实测值小，请重新核对区间')
    summary = {
      ...previous, status: 'active', handoff, openSource: 'manual',
      updatedAt: new Date(beijingTime(opens.endAt)).toISOString(), umamiOpens: opens.count,
      total: handoff.old.count + opens.count, daily: previous.daily ?? { before: {}, after: {} },
    }
  }
  for (const key of recentKeys) {
    const report = reports[key]
    if (!report || (previous[key] && beijingTime(report.endAt) <= Date.parse(previous[key].endAt))) continue
    const { count, startAt, endAt } = report
    summary = {
      ...summary,
      [key]: { count, startAt: new Date(beijingTime(startAt)).toISOString(), endAt: new Date(beijingTime(endAt)).toISOString() },
    }
  }
  return summary
}

function statsRequest(base, authHeaders, fetcher) {
  return async (endpoint, startAt, endAt, parameters) => {
    const url = new URL(`${base}/websites/${umamiWebsiteId}/${endpoint}`)
    url.search = new URLSearchParams({
      startAt: String(startAt), endAt: String(endAt - 1), timezone,
      hostname: new URL(analyticsOrigin).hostname, ...parameters,
    })
    const response = await fetcher(url, {
      headers: { ...authHeaders, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new Error(`Umami 查询失败（HTTP ${response.status}）`)
    return response.json()
  }
}

function eventQuery(request) {
  return (startAt, endAt) => request('events/series', startAt, endAt, {
    unit: 'day', event: rankHomeOpenEvent, path: rankHomePath,
  })
}

// Daily pageviews keep the whole-domain total growing after the legacy counter was retired.
function pageviewQuery(request) {
  return async (startAt, endAt) => {
    const series = await request('pageviews', startAt, endAt, { unit: 'day' })
    if (!Array.isArray(series?.pageviews)) throw new Error('Umami 浏览量响应格式错误')
    return series.pageviews
  }
}

// One pageview stats call carries both recent readings, so the pair never needs a second query.
function recentStatsQuery(request) {
  return async (startAt, endAt) => {
    const stats = await request('stats', startAt, endAt, { eventType: '1' })
    const visitors = stats?.visitors
    if (!Number.isSafeInteger(visitors) || visitors < 0) throw new Error('Umami 访客数格式错误')
    const views = Number.isSafeInteger(stats?.pageviews) && stats.pageviews >= 0 ? stats.pageviews : undefined
    if (stats?.pageviews !== undefined && views === undefined) console.warn('::warning::Umami 浏览量读数不可用，本次只更新访客数')
    return views === undefined ? { visitors } : { visitors, views }
  }
}

function cloudRequest(apiKey, fetcher) {
  if (!apiKey) throw new Error('缺少 UMAMI_API_KEY')
  return statsRequest('https://api.umami.is/v1', { Authorization: `Bearer ${apiKey}` }, fetcher)
}

export function cloudQuery(apiKey, fetcher = fetch) {
  return eventQuery(cloudRequest(apiKey, fetcher))
}

export function cloudPageviewQuery(apiKey, fetcher = fetch) {
  return pageviewQuery(cloudRequest(apiKey, fetcher))
}

export function cloudRecentQuery(apiKey, fetcher = fetch) {
  return recentStatsQuery(cloudRequest(apiKey, fetcher))
}

async function openSharedBoard(shareUrl, fetcher) {
  const url = URL.parse(shareUrl)
  const slug = url?.pathname.match(/^\/share\/([a-z0-9_-]{1,100})(?:\/[^/]+)?\/?$/i)?.[1]
  if (!slug || url.origin !== 'https://cloud.umami.is' || url.username || url.password || url.search || url.hash) {
    throw new Error('UMAMI_SHARE_URL 须填写 Umami Cloud 看板的原始 Share 链接')
  }
  for (const region of ['us', 'eu']) {
    const base = `https://gateway-${region}.umami.is/api`
    const response = await fetcher(new URL(`${base}/share/${slug}`), {
      headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15_000),
    })
    if (response.status === 404) continue
    if (!response.ok) throw new Error(`Umami 看板分享读取失败（HTTP ${response.status}）`)
    const share = await response.json()
    if (share?.shareType !== 4 || !hasSource(share.boardId) || !hasSource(share.token)
      || !Array.isArray(share.websiteIds) || !share.websiteIds.includes(umamiWebsiteId)) {
      throw new Error('Umami 分享须来自包含当前网站的 Website Board')
    }
    if (share.parameters?.allowFilter === false) {
      throw new Error('此看板分享关闭了筛选，无法核对网站与首页事件口径')
    }
    return statsRequest(base, { 'x-umami-share-token': share.token, 'x-umami-share-context': '1' }, fetcher)
  }
  throw new Error('找不到 Umami 看板分享，请检查链接是否已启用')
}

export function sharedBoardQueries(shareUrl, fetcher = fetch) {
  let reader
  const request = async (...args) => (await (reader ??= openSharedBoard(shareUrl, fetcher)))(...args)
  return { query: eventQuery(request), queryRecent: recentStatsQuery(request), queryPageviews: pageviewQuery(request) }
}
async function readRecentSummary(queryRecent, now) {
  const startAt = new Date(now - recentWindowMs).toISOString(), endAt = new Date(now).toISOString()
  const { visitors, views } = await queryRecent(now - recentWindowMs, now)
  return {
    recentVisitors: { count: visitors, startAt, endAt },
    ...(views === undefined ? {} : { recentViews: { count: views, startAt, endAt } }),
  }
}

async function dailyCounts(query, start, end) {
  const days = {}
  for (let from = start; from < end;) {
    const until = Math.min(midnight(dayName(from)) + 90 * dayMs, end)
    for (let day = midnight(dayName(from)); day < until; day += dayMs) days[dayName(day)] = null
    const rows = await query(from, until)
    if (!Array.isArray(rows)) throw new Error('Umami 事件响应格式错误')
    for (const row of rows) {
      // The series API returns the bucket label in the requested time zone.
      const date = typeof row?.t === 'string' ? row.t.slice(0, 10) : ''
      if (row?.x !== rankHomeOpenEvent || !Object.hasOwn(days, date)
        || midnight(date) < midnight(dayName(from)) || midnight(date) >= until
        || days[date] !== null || !Number.isSafeInteger(row.y) || row.y < 0) {
        throw new Error('Umami 事件名称、日期或计数不符合查询范围')
      }
      days[date] = row.y
    }
    from = until
  }
  return days
}

async function pageviewDays(queryPageviews, start, end) {
  const days = {}
  for (let from = start; from < end;) {
    const until = Math.min(midnight(dayName(from)) + 90 * dayMs, end)
    for (let day = midnight(dayName(from)); day < until; day += dayMs) days[dayName(day)] = null
    const rows = await queryPageviews(from, until)
    if (!Array.isArray(rows)) throw new Error('Umami 浏览量响应格式错误')
    for (const row of rows) {
      const date = typeof row?.t === 'string' ? row.t.slice(0, 10) : ''
      if (!Object.hasOwn(days, date) || days[date] !== null
        || !Number.isSafeInteger(row.y) || row.y < 0) {
        throw new Error('Umami 浏览量日期或计数不符合查询范围')
      }
      days[date] = row.y
    }
    from = until
  }
  return days
}

// The whole-domain total carries the retired counter's snapshot and then grows with Umami pageviews.
export function validateDomainBaseline(baseline) {
  if (!baseline) throw new Error('请先记录全站累计基点')
  const { at, count, source, scopeEvidence } = baseline
  if (!positiveInteger(count) || !hasSource(source) || !hasSource(scopeEvidence)) {
    throw new Error('全站累计基点须记录读数、来源与范围依据')
  }
  beijingTime(at)
}

export async function refreshDomainViews({ baseline, previous, queryPageviews, now }) {
  const saved = previous?.domain
  if (!baseline) return saved
  validateDomainBaseline(baseline)
  if (!queryPageviews) return saved
  if (saved && now <= Date.parse(saved.updatedAt)) return saved
  const start = beijingTime(baseline.at)
  if (now <= start) throw new Error('全站累计基点须早于查询时间')
  try {
    // Retain completed days so the snapshot survives provider retention; recheck the last two days.
    const refreshFrom = saved
      ? Math.max(start, midnight(dayName(Date.parse(saved.updatedAt))) - dayMs)
      : start
    const daily = { ...(saved?.daily ?? {}), ...await pageviewDays(queryPageviews, refreshFrom, now) }
    for (const [date, count] of Object.entries(saved?.daily ?? {})) {
      if ((daily[date] ?? 0) < (count ?? 0)) throw new Error('Umami 已归档的浏览量减少，保留最近一次成功汇总')
    }
    const pageviews = total(daily)
    if (pageviews < (saved?.pageviews ?? 0)) throw new Error('Umami 查询未覆盖最近成功的全站累计')
    return {
      baseline: baseline.count, baselineAt: baseline.at,
      updatedAt: new Date(now).toISOString(), pageviews, total: baseline.count + pageviews, daily,
    }
  } catch (error) {
    if (!saved) throw error
    console.warn('::warning::Umami 全站累计刷新失败，沿用最近一次成功汇总')
    return saved
  }
}

export async function verifyRankVisits(query, from, end) {
  const start = beijingTime(from)
  if (start >= end) throw new Error('验证起点须早于查询时间')
  const count = total(await dailyCounts(query, start, end))
  if (!positiveInteger(count)) throw new Error('查询成功，但尚未查到同口径首页打开事件')
  return count
}

export async function refreshRankVisits({ handoff, previous, query, now }) {
  if (handoff === null && previous.status === 'pending') return previous
  checkSealedHandoff(handoff, previous)
  const start = beijingTime(handoff.at)
  const alreadyPublished = previous.status === 'active'
  const incremental = alreadyPublished && previous.openSource !== 'manual'
  if (now <= start) throw new Error('交接时刻须早于查询时间')
  if (alreadyPublished && now <= Date.parse(previous.updatedAt)) return previous
  try {
    const before = incremental ? previous.daily.before : await dailyCounts(query, beijingTime(handoff.verified.from), start)
    if (!incremental) {
      const verifiedEnd = beijingTime(handoff.verified.through)
      const verified = verifiedEnd === start ? total(before) : await verifyRankVisits(query, handoff.verified.from, verifiedEnd)
      if (verified < handoff.verified.count) throw new Error('交接前的事件无法复核')
    }
    // Retain completed days so they survive provider retention. Recheck the last two days for delayed ingestion.
    const refreshFrom = incremental
      ? Math.max(start, midnight(dayName(Date.parse(previous.updatedAt))) - dayMs)
      : start
    const after = { ...(alreadyPublished ? previous.daily.after : {}), ...await dailyCounts(query, refreshFrom, now) }
    for (const [date, count] of Object.entries(previous.daily?.after ?? {})) {
      if ((after[date] ?? 0) < (count ?? 0)) throw new Error('Umami 已归档的计数减少，保留最近一次成功汇总')
    }
    const umamiOpens = total(after)
    if (umamiOpens < (previous.umamiOpens ?? 0)) throw new Error('Umami 查询未覆盖最近成功的首页打开累计')
    return {
      status: 'active', handoff, updatedAt: new Date(now).toISOString(), umamiOpens,
      total: handoff.old.count + umamiOpens, daily: { before, after },
    }
  } catch (error) {
    if (!alreadyPublished) throw error
    console.warn('::warning::Umami 刷新失败，使用最近一次成功汇总及原更新时间')
    return previous
  }
}

export async function refreshPublicVisitSummary({
  handoff, previous, query, queryRecent, queryPageviews, domainBaseline, now,
}) {
  const cumulative = await refreshRankVisits({ handoff, previous, query, now })
  const domain = await refreshDomainViews({ baseline: domainBaseline, previous, queryPageviews, now })
  let { recentVisitors, recentViews } = previous
  if (queryRecent && (!recentVisitors || now > Date.parse(recentVisitors.endAt))) {
    try {
      const recent = await readRecentSummary(queryRecent, now)
      recentVisitors = recent.recentVisitors
      recentViews = recent.recentViews ?? recentViews
    } catch {
      console.warn('::warning::Umami 近 7 天汇总刷新失败，沿用上次成功的读数及查询区间')
    }
  }
  const unchanged = cumulative === previous
    && recentVisitors === previous.recentVisitors && recentViews === previous.recentViews
    && (domain ?? undefined) === (previous.domain ?? undefined)
  if (unchanged) return previous
  return {
    ...cumulative,
    ...(domain ? { domain } : {}),
    ...(recentVisitors ? { recentVisitors } : {}),
    ...(recentViews ? { recentViews } : {}),
  }
}

export function publicVisitSummary(summary) {
  const { status, total, updatedAt, domain, recentVisitors, recentViews } = summary
  // Publish the recent pair only while both readings still share one seven-day window.
  const paired = recentViews && recentVisitors
    && recentViews.startAt === recentVisitors.startAt && recentViews.endAt === recentVisitors.endAt
  return {
    status,
    ...(status === 'active' ? { total, updatedAt } : {}),
    ...(domain ? { domainTotal: domain.total, domainUpdatedAt: domain.updatedAt } : {}),
    ...(recentVisitors ? { recentVisitors } : {}),
    ...(paired ? { recentViews } : {}),
  }
}

async function writeJson(target, value) {
  const temp = new URL(`${target.href}.${process.pid}.tmp`)
  try {
    await writeFile(temp, JSON.stringify(value, null, 2) + '\n')
    await rename(temp, target)
  } finally {
    await rm(temp, { force: true })
  }
}

async function main() {
  const apiKey = process.env.UMAMI_API_KEY
  const shareUrl = process.env.UMAMI_SHARE_URL?.trim()
  const shareReaders = shareUrl ? sharedBoardQueries(shareUrl) : undefined
  const readers = apiKey
    ? { query: cloudQuery(apiKey), queryRecent: cloudRecentQuery(apiKey), queryPageviews: cloudPageviewQuery(apiKey) }
    : shareReaders
  const now = Math.floor(Date.now() / 1000) * 1000
  if (process.argv[2] === '--verify-share') {
    if (!shareReaders) throw new Error('缺少 UMAMI_SHARE_URL')
    const recent = await readRecentSummary(shareReaders.queryRecent, now)
    const opens = total(await dailyCounts(shareReaders.query, now - recentWindowMs, now))
    const views = recent.recentViews ? `、浏览 ${recent.recentViews.count} 次` : '（本次未取到浏览量）'
    console.log(`看板分享只读验证通过。近 7 天站点访客 ${recent.recentVisitors.count} 人${views}，首页打开事件 ${opens} 次。`)
    return
  }
  if (process.argv[2] === '--verify-from') {
    if (!readers) throw new Error('缺少 UMAMI_SHARE_URL 或 UMAMI_API_KEY')
    const from = process.argv[3]
    const count = await verifyRankVisits(readers.query, from, now)
    const through = new Date(now + offset).toISOString().slice(0, 19) + '+08:00'
    console.log(`Umami 榜单首页打开事件 [${from}, ${through}) 共 ${count} 次`)
    const recent = await readRecentSummary(readers.queryRecent, now)
    const views = recent.recentViews ? `、浏览 ${recent.recentViews.count} 次` : '（本次未取到浏览量）'
    console.log(`Umami 近 7 天站点访客 ${recent.recentVisitors.count} 人${views}，查询截至 ${through}`)
    return
  }
  const handoff = JSON.parse(await readFile(new URL('../rank/visit-handoff.json', import.meta.url), 'utf8'))
  const archiveFile = new URL('../data/rank-visit-archive.json', import.meta.url)
  const archive = JSON.parse(await readFile(archiveFile, 'utf8'))
  const output = new URL('../rank/public/visits.json', import.meta.url)
  const published = JSON.parse(await readFile(output, 'utf8'))
  const previous = archive.syncCheckpoint ?? published
  if (previous.status === 'active' && (!previous.handoff || !previous.daily)) {
    throw new Error('访问档案缺少已启用累计的交接记录或逐日汇总')
  }
  const reports = archive.manualUmamiReports ?? {}
  // In the collection stage, check both aggregate permissions before publishing a first recent summary.
  const queryRecent = !apiKey && shareReaders && handoff === null
    ? async (start, end) => {
      await dailyCounts(shareReaders.query, start, end)
      return shareReaders.queryRecent(start, end)
    }
    : readers?.queryRecent
  const summary = readers
    ? await refreshPublicVisitSummary({
      handoff, previous, ...readers, queryRecent, domainBaseline: archive.domainBaseline, now,
    })
    : refreshManualVisitSummary({ handoff, previous, reports, now })
  const nextPublic = publicVisitSummary(summary)
  if (summary !== previous || (archive.syncCheckpoint == null && previous.daily)) {
    await writeJson(archiveFile, { ...archive, syncCheckpoint: summary })
  }
  if (JSON.stringify(published) !== JSON.stringify(nextPublic)) {
    await writeJson(output, nextPublic)
  }
}

if (import.meta.main ?? (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)) {
  await main().catch(error => { console.error(error.message); process.exitCode = 1 })
}
