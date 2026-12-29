import test from 'node:test'
import assert from 'node:assert/strict'
import { guideRows, popupResults } from '../src/utils/search.ts'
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
  assert.equal(find('快闪', '2026-12-23').length, 2)
  assert.equal(find('在办快闪', '2026-12-23').length, 0)
  assert.equal(find('即将举办快闪', dates.startsOn).length, 0)
  assert.equal(find('上海 即将举办快闪 排球少年', '2026-12-23')[0].group, 'upcoming')
  assert.equal(find('待核快闪', dates.startsOn)[0].name, '漫威')
  assert.equal(find('快闪', '2027-01-27').length, 1)
  assert.equal(find('漫威', dates.startsOn), undefined)
})
test('常设店营业截止日当天仍显示，次日关闭', () => {
  const item = { ...shop, closesOn: '2027-01-15' }
  assert.equal(shopDisplayStatus(item, item.closesOn), 'open')
  assert.equal(shopDisplayStatus(item, '2027-01-16'), 'closed')
})
test('预告按开场日排序，待核链接限 HTTPS，已结束及大屏不混入', () => {
  const dirs = directoryDigest({zx:{shops:[
    { ...shop, name: '跨年', limited: dates },
    { ...shop, name: '首发', limited: {...dates, startsOn: '2026-12-19', endsOn: undefined},
      sources: [{url:'https://example.org/post'}] },
    { ...shop, name: '大屏', limited: {...dates,category:'screen'} },
    { ...shop, name: '已结束', limited: {...dates,startsOn:'2026-12-01',endsOn:'2026-12-10'} },
  ]}})
  const find = q => popupResults([place],dirs,q,'2026-12-15')
  assert.deepEqual(find('即将举办快闪').map(row=>row.name), ['首发','跨年'])
  assert.deepEqual(find('待核快闪').map(row=>row.reviewUrl), ['https://example.org/post'])
  assert.equal(find('快闪').length,2)
  assert.equal(find('在办快闪').length,0)
})
test('结束日未知同时在办与待核，促销、大屏不进快闪列表', () => {
  const dirs = directoryDigest({ zx: { shops: ['slow','popup','promotion','screen'].map(category => ({
    ...shop, name: category, limited: {...dates, endsOn:undefined,category},
  })) } })
  for (const q of ['快闪','在办快闪','待核快闪']) {
    const rows = popupResults([place],dirs,q,'2027-06-01')
    assert.deepEqual(rows.map(r=>r.name),['slow','popup'])
    assert.ok(rows.every(r=>r.uncertain && r.group === (q === '待核快闪'?'review':'ongoing')))
  }
})

test('指南继承城市和快闪指令，忽略普通榜单搜索，空城市不回退全国', () => {
  const places = [place, { ...place, id: 'gz', city: '广州' }]
  const data = { shops: [{ ...shop, name: '主题店', limited: dates }] }
  const dirs = directoryDigest({ zx: data, gz: data })
  const rows = (city, query = '') => guideRows(places, dirs, city, query, '2026-12-28')
  assert.equal(rows('').length, 2)
  assert.deepEqual(rows('广州', '普通关键词').map(r => r.id), ['gz'])
  assert.equal(rows('上海', '待核快闪').length, 0)
  assert.equal(rows('苏州').length, 0)
})
