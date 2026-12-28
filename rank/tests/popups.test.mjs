import test from 'node:test'
import assert from 'node:assert/strict'
import { popupResults } from '../src/utils/search.ts'
import { shopDisplayStatus } from '../src/utils/shopDirectory.ts'
import { directoryDigest } from '../scripts/directory-digest.mjs'
const place = { id: 'zx', city: '上海', name: '五角场', published: true }
const shop = { status: 'recent', operatingConfirmation: 'official-listing' }
const dates = { startsOn: '2026-12-24', endsOn: '2027-01-26', scope: 'store' }
test('快闪按活动逐条匹配，保留边界，排除大屏、闭店和常设店', () => {
  const dirs = directoryDigest({ zx: { shops: [
    { ...shop, name: '羚邦', aliases: ['排球少年'], limited: dates },
    { ...shop, name: '漫威', limited: { ...dates, endsOn: undefined } },
    { ...shop, name: '大屏', limited: { ...dates, category: 'screen' } },
    { ...shop, name: '旧店', status: 'closed', limited: dates },
    { ...shop, name: '常设' },
  ] } })
  const find = (q, date) => popupResults([place], dirs, q, date)
  assert.deepEqual(find('快闪', dates.startsOn).map(x => x.uncertain), [false, true])
  assert.equal(find('上海 在办快闪 排球少年', dates.endsOn)[0].name, '羚邦')
  assert.equal(find('快闪', '2026-12-23').length, 0)
  assert.equal(find('快闪', '2027-01-27').length, 1)
  assert.equal(find('漫威', dates.startsOn), undefined)
})
test('常设店营业截止日当天仍显示，次日关闭', () => {
  const item = { ...shop, closesOn: '2027-01-15' }
  assert.equal(shopDisplayStatus(item, item.closesOn), 'open')
  assert.equal(shopDisplayStatus(item, '2027-01-16'), 'closed')
})
