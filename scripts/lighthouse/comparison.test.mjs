import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareRow, median } from './comparison.mjs'

const key = 'mobile:rank/'
const baseline = { lcp: 2500, performance: 90, total: 1000, cls: 0.1, tbt: 200 }
const profile = { mode: 'local', browser: 'HeadlessChrome/139', runner: 'ubuntu24-X64' }
const sample = (index, values = {}, browser = profile.browser) => ({
  mode: 'local', runId: String(index), startedAt: '2026-11-2' + index,
  commit: String(index).repeat(40),
  rows: { [key]: { values: { ...baseline, ...values }, profile: { ...profile, browser } } },
})

test('uses the middle of three measurements', () => {
  assert.equal(median([2700, 9500, 2500]), 2700)
})

test('requires strict thresholds and both an absolute and relative increase when configured', () => {
  const history = { local: [sample(1), sample(2)] }
  const exact = sample(3, { lcp: 3000, performance: 85, total: 1200, cls: 0.15, tbt: 275 })
  assert.deepEqual(compareRow(exact, key, history).alerts, [])
  const over = sample(3, { lcp: 3001, performance: 84, total: 1201, cls: 0.151, tbt: 276 })
  assert.deepEqual(compareRow(over, key, history).alerts, ['lcp', 'performance', 'total', 'cls', 'tbt'])
  const slowHistory = { local: [sample(1, { lcp: 4000 }), sample(2, { lcp: 4000 })] }
  assert.deepEqual(compareRow(sample(3, { lcp: 4700 }), key, slowHistory).alerts, [])
})

test('shows a delta for a single baseline but flags regressions only across independent runs', () => {
  const now = sample(3, { lcp: 4200 })
  const only = compareRow(now, key, { local: [sample(1), sample(3)] })
  assert.equal(only.delta.lcp, 1700)
  assert.deepEqual(only.alerts, [])
  const noisy = compareRow(now, key, { local: [sample(1), sample(2, { lcp: 4100 })] })
  assert.deepEqual(noisy.alerts, [])
})

test('compares a PR against its exact base and ignores newer measurements in the regression window', () => {
  const first = sample(1)
  const base = sample(2, { lcp: 2800 })
  const history = { local: [first, base, sample(3, { lcp: 10000 })] }
  const now = sample(4, { lcp: 3550 })
  const result = compareRow(now, key, history, base.commit)
  assert.equal(result.reference.commit, base.commit)
  assert.equal(result.delta.lcp, 750)
  assert.deepEqual(result.alerts, ['lcp'])
  assert.match(compareRow(now, key, history, 'f'.repeat(40)).note, /未找到 PR 基准提交/)
})

test('explains incompatible browsers, missing versions, and missing same-mode history', () => {
  const now = sample(3)
  const history = { local: [sample(1, {}, 'HeadlessChrome/138')] }
  assert.match(compareRow(now, key, history).note, /浏览器/)
  assert.match(compareRow({ ...now, commit: null }, key, history).note, /无法确认/)
  assert.match(compareRow({ ...now, mode: 'online' }, key, history).note, /尚无/)
})
