// Temporary read-only audit: prints rank_home_open counts for the handoff seal.
import { sharedBoardQueries } from './refresh-rank-visits.mjs'

const shareUrl = process.env.UMAMI_SHARE_URL?.trim()
if (!shareUrl) throw new Error('缺少 UMAMI_SHARE_URL')
const { query, queryRecent } = sharedBoardQueries(shareUrl)
const launched = Date.parse('2026-12-03T12:06:36+08:00')
const cutoff = Date.parse('2026-12-03T14:43:34+08:00')
const now = Date.now()

const sum = rows => rows.reduce((total, row) => total + row.y, 0)
const before = await query(launched, cutoff)
const after = await query(cutoff, now)
const recent = await queryRecent(cutoff, now)
console.log('daily before cutoff:', JSON.stringify(before))
console.log(`opens [launch, cutoff) = ${sum(before)}`)
console.log('daily after cutoff:', JSON.stringify(after))
console.log(`opens [cutoff, now) = ${sum(after)}`)
console.log(`opens [launch, now) = ${sum(before) + sum(after)}`)
console.log('pageviews [cutoff, now):', JSON.stringify(recent))
