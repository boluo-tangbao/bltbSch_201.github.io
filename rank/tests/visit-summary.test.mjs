import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudQuery, cloudRecentQuery, publicVisitSummary, refreshDomainViews, refreshManualVisitSummary, refreshPublicVisitSummary, refreshRankVisits, sharedBoardQueries, verifyRankVisits } from '../../scripts/refresh-rank-visits.mjs'
import { rankHomeOpenEvent, rankHomePath, umamiWebsiteId } from '../../assets/js/analytics.js'

const handoff = {
  at: '2026-12-01T12:00:00+08:00', scope: rankHomePath,
  old: { metric: 'page_pv', count: 695, source: 'fixture', scopeEvidence: 'fixture' },
  verified: { from: '2026-11-29T12:00:00+08:00', through: '2026-11-30T12:00:00+08:00', count: 2, source: 'fixture' },
}
const pending = { status: 'pending' }
const row = (date, y) => ({ t: date + ' 00:00:00', x: rankHomeOpenEvent, y })
const now = Date.parse('2026-12-02T08:23:00+08:00')

test('reads only the configured website aggregates through its public board', async () => {
  const slug = 'test-share'
  const shareUrl = `https://cloud.umami.is/share/${slug}/Rank`
  const requests = []
  const { query, queryRecent } = sharedBoardQueries(shareUrl, (url, options) => {
    requests.push(url.href)
    assert.equal(options.redirect, 'error')
    if (url.pathname === `/api/share/${slug}`) {
      assert.equal(options.headers['x-umami-share-token'], undefined)
      if (url.hostname === 'gateway-us.umami.is') return new Response(null, { status: 404 })
      return Response.json({ shareType: 4, boardId: 'board-test', websiteIds: [umamiWebsiteId], token: 'shared-token' })
    }
    assert.equal(url.hostname, 'gateway-eu.umami.is')
    assert.equal(url.searchParams.get('hostname'), 'boluo-tangbao.github.io')
    assert.equal(url.searchParams.get('startAt'), '1000')
    assert.equal(url.searchParams.get('endAt'), '1999')
    assert.equal(options.headers.Authorization, undefined)
    assert.equal(options.headers['x-umami-share-token'], 'shared-token')
    assert.equal(options.headers['x-umami-share-context'], '1')
    if (url.pathname === `/api/websites/${umamiWebsiteId}/stats`) {
      assert.equal(url.searchParams.get('eventType'), '1')
      return Response.json({ visitors: 4, pageviews: 12 })
    }
    assert.equal(url.pathname, `/api/websites/${umamiWebsiteId}/events/series`)
    assert.equal(url.searchParams.get('event'), rankHomeOpenEvent)
    assert.equal(url.searchParams.get('path'), rankHomePath)
    return Response.json([])
  })
  assert.deepEqual(await queryRecent(1000, 2000), { visitors: 4, views: 12 })
  assert.deepEqual(await query(1000, 2000), [])
  assert.equal(requests.length, 4)
})

test('rejects edit links, other sites, and shares that disable filters', async () => {
  const badLink = sharedBoardQueries('https://cloud.umami.is/boards/edit', () => { throw new Error('unexpected request') })
  await assert.rejects(badLink.queryRecent(1000, 2000), /原始 Share 链接/)
  const fixture = { shareType: 4, boardId: 'board-test', websiteIds: [umamiWebsiteId], token: 'shared-token' }
  const shareUrl = 'https://cloud.umami.is/share/test-share'
  const wrongSite = sharedBoardQueries(shareUrl, () => Response.json({ ...fixture, websiteIds: ['other-site'] }))
  await assert.rejects(wrongSite.queryRecent(1000, 2000), /包含当前网站/)
  const disabled = sharedBoardQueries(shareUrl, () => Response.json({ ...fixture, parameters: { allowFilter: false } }))
  await assert.rejects(disabled.queryRecent(1000, 2000), /关闭了筛选/)
})

test('free plan imports sourced dashboard readings independently and only seals the matching period', async () => {
  const visitors = { count: 19, startAt: '2026-11-25T00:00:00+08:00', endAt: '2026-12-02T00:00:00+08:00', source: 'fixture Overview' }
  const views = { count: 140, startAt: visitors.startAt, endAt: visitors.endAt, source: visitors.source }
  const opens = { count: 6, startAt: handoff.at, endAt: '2026-12-02T00:00:00+08:00', source: 'fixture homepage event export' }
  const recent = refreshManualVisitSummary({
    handoff: null, previous: pending, reports: { recentVisitors: visitors, recentViews: views }, now,
  })
  assert.equal(recent.status, 'pending')
  assert.equal(recent.recentVisitors.count, 19)
  assert.equal(recent.recentViews.count, 140)
  const summary = refreshManualVisitSummary({ handoff, previous: recent, reports: { postHandoffOpens: opens }, now })
  assert.deepEqual(publicVisitSummary(summary), {
    status: 'active', total: 701, updatedAt: '2026-12-01T16:00:00.000Z',
    recentVisitors: recent.recentVisitors, recentViews: recent.recentViews,
  })
  // A stale recent view count that no longer shares the visitor window never reaches the public summary.
  assert.equal(publicVisitSummary({ ...summary, recentViews: { ...recent.recentViews, endAt: '2026-12-01T16:00:01.000Z' } }).recentViews, undefined)
  assert.equal(summary.openSource, 'manual')
  assert.deepEqual(summary.daily.after, {})
  assert.equal(refreshManualVisitSummary({ handoff, previous: summary, reports: { postHandoffOpens: opens }, now }), summary)
  assert.throws(() => refreshManualVisitSummary({
    handoff, previous: summary, reports: { postHandoffOpens: { ...opens, count: 5, endAt: '2026-12-02T01:00:00+08:00' } }, now,
  }), /比上次实测值小/)
  assert.throws(() => refreshManualVisitSummary({
    handoff, previous: pending, reports: { postHandoffOpens: { ...opens, startAt: visitors.startAt } }, now,
  }), /交接时刻/)
  assert.throws(() => refreshManualVisitSummary({
    handoff: null, previous: pending, reports: { recentVisitors: { ...visitors, startAt: '2026-11-26T00:00:00+08:00' } }, now,
  }), /连续 7 天/)
  assert.throws(() => refreshManualVisitSummary({
    handoff: null, previous: pending, reports: { recentVisitors: visitors, recentViews: { ...views, endAt: '2026-12-01T00:00:00+08:00' } }, now,
  }), /同一次连续七天/)
  const bounds = []
  const automated = await refreshRankVisits({
    handoff, previous: summary, now, query: async (start, end) => {
      bounds.push([start, end])
      return start === Date.parse(handoff.at) ? [row('2026-12-01', 7)] : [row('2026-11-30', 2)]
    },
  })
  assert.deepEqual(bounds.at(-1), [Date.parse(handoff.at), now])
  assert.equal(automated.total, 702)
})

test('queries only the production home event, with a single exclusive end boundary', async () => {
  const query = cloudQuery('test-key', (url, options) => {
    assert.equal(url.origin, 'https://api.umami.is')
    assert.equal(url.pathname, `/v1/websites/${umamiWebsiteId}/events/series`)
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      startAt: '1000', endAt: '1999', unit: 'day', timezone: 'Asia/Shanghai',
      event: rankHomeOpenEvent, path: rankHomePath, hostname: 'boluo-tangbao.github.io',
    })
    assert.equal(options.headers.Authorization, 'Bearer test-key')
    return new Response('[]')
  })
  assert.deepEqual(await query(1000, 2000), [])
  await assert.rejects(() => verifyRankVisits(async () => [], handoff.verified.from, now), /尚未查到/)
})

test('reads both recent totals from one seven-day stats call', async () => {
  const calls = []
  const queryRecent = cloudRecentQuery('test-key', (url, options) => {
    calls.push(url)
    assert.equal(url.origin, 'https://api.umami.is')
    assert.equal(url.pathname, `/v1/websites/${umamiWebsiteId}/stats`)
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      startAt: String(now - 7 * 86_400_000), endAt: String(now - 1),
      timezone: 'Asia/Shanghai', hostname: 'boluo-tangbao.github.io', eventType: '1',
    })
    assert.equal(options.headers.Authorization, 'Bearer test-key')
    return Response.json({ visitors: 26, visits: 35, pageviews: 210, comparison: { visitors: 41 } })
  })
  const failed = async () => { throw new Error('mock offline') }
  const window = { startAt: '2026-11-25T00:23:00.000Z', endAt: '2026-12-02T00:23:00.000Z' }
  const summary = await refreshPublicVisitSummary({ handoff: null, previous: pending, query: failed, queryRecent, now })
  assert.equal(calls.length, 1)
  assert.deepEqual(summary, {
    status: 'pending',
    recentVisitors: { count: 26, ...window },
    recentViews: { count: 210, ...window },
  })
  assert.equal(await refreshPublicVisitSummary({
    handoff: null, previous: summary, query: failed, queryRecent: failed, now: now + 1000,
  }), summary)
  const zero = cloudRecentQuery('test-key', () => Response.json({ visitors: 0, pageviews: 0 }))
  assert.deepEqual(await zero(1000, 2000), { visitors: 0, views: 0 })
  // A response without a usable pageview count still refreshes the visitor reading.
  const noViews = cloudRecentQuery('test-key', () => Response.json({ visitors: 3, visits: 5 }))
  assert.deepEqual(await noViews(1000, 2000), { visitors: 3 })
  const staleViews = await refreshPublicVisitSummary({
    handoff: null, previous: summary, query: failed, queryRecent: noViews, now: now + 2000,
  })
  assert.deepEqual(publicVisitSummary(staleViews).recentVisitors, { count: 3, startAt: '2026-11-25T00:23:02.000Z', endAt: '2026-12-02T00:23:02.000Z' })
  assert.equal(publicVisitSummary(staleViews).recentViews, undefined)
  const malformed = cloudRecentQuery('test-key', () => Response.json({ visitors: '26' }))
  await assert.rejects(malformed(1000, 2000), /访客数格式错误/)
})

test('adds only post-handoff events, keeps Beijing-day gaps and retains the last successful summary', async () => {
  const bounds = []
  const query = async (from, until) => {
    bounds.push([from, until])
    if (until === Date.parse(handoff.verified.through)) return [row('2026-11-30', 2)]
    return until === now ? [row('2026-12-01', 4), row('2026-12-02', 2)] : [row('2026-11-30', 3), row('2026-12-01', 2)]
  }
  const summary = await refreshRankVisits({ handoff, previous: pending, query, now })
  const cutoff = Date.parse(handoff.at)
  const from = Date.parse(handoff.verified.from)
  assert.deepEqual(bounds, [[from, cutoff], [from, Date.parse(handoff.verified.through)], [cutoff, now]])
  assert.equal(summary.total, 701)
  assert.equal(summary.umamiOpens, 6)
  assert.deepEqual(summary.daily.before, { '2026-11-29': null, '2026-11-30': 3, '2026-12-01': 2 })
  assert.equal(summary.updatedAt, '2026-12-02T00:23:00.000Z')
  const updated = await refreshRankVisits({
    handoff, previous: summary, now: now + 1000,
    query: async () => [row('2026-12-01', 4), row('2026-12-02', 3)],
  })
  assert.equal(updated.total, 702)
  assert.deepEqual(updated.daily.before, summary.daily.before)
  const failed = async () => { throw new Error('mock offline') }
  const withVisitors = await refreshPublicVisitSummary({
    handoff, previous: summary, now: now + 1000, query: failed, queryRecent: async () => ({ visitors: 12, views: 96 }),
  })
  assert.equal(withVisitors.updatedAt, summary.updatedAt)
  assert.equal(withVisitors.recentVisitors.endAt, '2026-12-02T00:23:01.000Z')
  assert.equal(withVisitors.recentViews.count, 96)
  const visitsUpdated = await refreshPublicVisitSummary({
    handoff, previous: withVisitors, now: now + 2000, queryRecent: failed,
    query: async () => [row('2026-12-01', 5), row('2026-12-02', 3)],
  })
  assert.equal(visitsUpdated.total, 703)
  assert.equal(visitsUpdated.recentVisitors, withVisitors.recentVisitors)
  assert.equal(visitsUpdated.updatedAt, '2026-12-02T00:23:02.000Z')
  assert.deepEqual(publicVisitSummary(visitsUpdated), {
    status: 'active', total: 703, updatedAt: '2026-12-02T00:23:02.000Z',
    recentVisitors: withVisitors.recentVisitors, recentViews: withVisitors.recentViews,
  })
  assert.equal(await refreshRankVisits({ handoff, previous: summary, query: failed, now: now + 1000 }), summary)
  assert.equal(await refreshRankVisits({ handoff, previous: summary, query: async () => [], now: now + 1000 }), summary)
  await assert.rejects(() => refreshRankVisits({ handoff, previous: pending, query: failed, now }), /mock offline/)
  assert.equal(await refreshRankVisits({ handoff: null, previous: pending, query: failed, now }), pending)
  await assert.rejects(() => refreshRankVisits({
    handoff: { ...handoff, scope: 'boluo-tangbao.github.io' }, previous: pending, query, now,
  }), /首页 page_pv/)
})

test('grows the whole-domain total from the archived snapshot with post-snapshot pageviews', async () => {
  const domainBaseline = { at: '2026-12-03T14:43:34+08:00', count: 2434, source: 'fixture', scopeEvidence: 'fixture' }
  const bounds = []
  const queryPageviews = async (start, end) => { bounds.push([start, end]); return 100 }
  const at = Date.parse('2026-12-04T09:00:00+08:00')
  const summary = await refreshPublicVisitSummary({
    handoff: null, previous: pending, query: async () => [], queryPageviews, domainBaseline, now: at,
  })
  assert.equal(summary.status, 'pending')
  assert.equal(summary.domain.total, 2534)
  assert.deepEqual(bounds, [[Date.parse(domainBaseline.at), at]])
  assert.deepEqual(publicVisitSummary(summary), {
    status: 'pending', domainTotal: 2534, domainUpdatedAt: new Date(at).toISOString(),
  })
  const failed = async () => { throw new Error('mock offline') }
  const kept = await refreshPublicVisitSummary({
    handoff: null, previous: summary, query: async () => [], queryPageviews: failed, domainBaseline, now: at + 3600_000,
  })
  assert.equal(kept.domain.total, 2534)
  // A reading that would make the published total shrink never replaces it.
  const shrunk = await refreshPublicVisitSummary({
    handoff: null, previous: summary, query: async () => [], queryPageviews: async () => 1, domainBaseline, now: at + 3600_000,
  })
  assert.equal(shrunk.domain.total, 2534)
  await assert.rejects(() => refreshPublicVisitSummary({
    handoff: null, previous: pending, query: async () => [], queryPageviews: failed, domainBaseline, now: at,
  }), /mock offline/)
  await assert.rejects(() => refreshDomainViews({
    baseline: { ...domainBaseline, count: 0 }, previous: pending, queryPageviews, now: at,
  }), /全站累计基点/)
})

test('seals an archived combined total when events only start after the old snapshot', async () => {
  const combined = {
    ...handoff,
    old: { ...handoff.old, metric: 'combined_views', count: 841 },
    verified: { from: '2026-11-30T12:00:00+08:00', through: handoff.at, count: 3, source: 'fixture' },
  }
  const query = async start => start === Date.parse(combined.at)
    ? [row('2026-12-01', 4), row('2026-12-02', 2)]
    : [row('2026-11-30', 3)]
  const summary = await refreshRankVisits({ handoff: combined, previous: pending, now, query })
  assert.equal(summary.total, 847)
  assert.equal(summary.umamiOpens, 6)
  await assert.rejects(() => refreshRankVisits({
    handoff: { ...combined, old: { ...combined.old, metric: '估算' } }, previous: pending, now, query,
  }), /combined_views/)
})
