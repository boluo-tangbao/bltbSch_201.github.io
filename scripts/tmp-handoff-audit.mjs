// Temporary read-only audit: prints rank_home_open counts for the handoff seal.
import { sharedBoardQueries } from './refresh-rank-visits.mjs'

const shareUrl = process.env.UMAMI_SHARE_URL?.trim()
if (!shareUrl) throw new Error('缺少 UMAMI_SHARE_URL')
const { query } = sharedBoardQueries(shareUrl)
const from = Date.parse('2026-11-29T14:49:26+08:00')
const at = Date.parse('2026-11-30T00:36:15+08:00')
const now = Date.now()

const sum = rows => rows.reduce((total, row) => total + row.y, 0)
const before = await query(from, at)
const after = await query(at, now)
console.log('daily before seal:', JSON.stringify(before))
console.log(`opens [seal from, seal at) = ${sum(before)}`)
console.log('daily after seal:', JSON.stringify(after))
console.log(`opens [seal at, now) = ${sum(after)}`)
console.log(`opens [seal from, now) = ${sum(before) + sum(after)}`)
