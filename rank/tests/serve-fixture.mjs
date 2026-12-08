import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { directoryDigest } from '../scripts/directory-digest.mjs'

const root = fileURLToPath(new URL('../', import.meta.url)), empty = process.argv.includes('--empty'), target = resolve(root, empty ? '.fixture-empty' : '.fixture-app')
mkdirSync(target, { recursive: true })
for (const item of ['src', 'index.html', 'guide', 'qa']) cpSync(resolve(root, item), resolve(target, item), { recursive: true })
// The copied source sits one directory deeper than the real app.
const mascotSource = resolve(target, 'src/data/mascots.ts')
writeFileSync(mascotSource, readFileSync(mascotSource, 'utf8').replace('../../../docs/', '../../../../docs/'))
const sharedStyles = resolve(target, 'src/design-system.css')
writeFileSync(sharedStyles, readFileSync(sharedStyles, 'utf8').replaceAll('../../assets/css/', '../../../assets/css/'))
mkdirSync(resolve(target, 'public/images/places'), { recursive: true })
cpSync(resolve(root, 'public/favicon.svg'), resolve(target, 'public/favicon.svg'))
mkdirSync(resolve(target, 'public/brand'), { recursive: true })
cpSync(resolve(root, 'public/brand/bilibili-tv.svg'), resolve(target, 'public/brand/bilibili-tv.svg'))
const site = JSON.parse(readFileSync(resolve(root, 'src/data/site.json'), 'utf8'))
site.cityColors = { '测试甲城': '#b95b43', '测试乙城': '#507ba2' }
writeFileSync(resolve(target, 'src/data/site.json'), JSON.stringify(site))
const places = Array.from({ length: 28 }, (_, index) => ({
  id: `demo-${index}`, name: index === 0 ? '仅供测试的虚构店铺与很长很长很长的中文名称（演示）' : `虚构店铺 ${index}（演示）`,
  city: index % 2 ? '测试乙城' : '测试甲城', tier: ['hang', 'top', 'above', 'npc', 'bad'][Math.floor(index / 7)], order: index * 10,
  summary: 'TEST 咖啡与陈列，中文短评换行测试。\n这是虚构的自动化测试素材，不代表真实体验。', details: '第一段中文详情。\n第二段体验与理由。<script>不是可执行内容</script>',
  tags: ['测试标签'], cover: index === 0 ? 'images/places/test.svg' : null, gallery: [], visitedAt: index === 0 ? '2026-09' : null, updatedAt: '2026-09-18', published: true,
  location: index < 4 ? { lat: 30 + index * 0.03, lng: 120 + index * 0.03, coordinateSystem: 'wgs84', address: '虚构测试地址，仅用于功能验证' } : null,
}))
places.push({ ...places[0], id: 'hidden', name: '不可见草稿', published: false })
writeFileSync(resolve(target, 'src/data/places.json'), JSON.stringify(empty ? {} : Object.fromEntries(['测试甲城', '测试乙城'].map(city => [city, places.filter(p => p.city === city).map(({ city, ...entry }) => entry)]))))
writeFileSync(resolve(target, 'src/data/updates.json'), JSON.stringify(empty ? [] : [
  { id: 'added-test', placeId: 'demo-0', type: 'added', note: '仅供测试的新增原因', date: '2026-09-18' },
  { id: 'hidden-update', placeId: 'hidden', type: 'added', note: '不可见更新原因', date: '2026-09-18' },
]))
// Time-sensitive fixtures stay inside the ignored test checkout.
const testShop = { name: '测试常设店', floor: '负一层', status: 'listed', operatingConfirmation: 'official-listing', note: '仅用于功能验证', sources: [{ label: '测试来源', url: 'https://example.com/fixture' }] }
writeFileSync(resolve(target, 'src/data/shop-directories.json'), JSON.stringify(empty ? {} : { 'demo-0': {
  area: '测试商圈', checkedAt: '2026-10-29', shops: [
    testShop,
    { ...testShop, name: '测试本期主题', hostShop: testShop.name, limited: { scope: 'theme', period: '2026年10月25日—10月29日', startsOn: '2026-10-25', endsOn: '2026-10-29' } },
    { ...testShop, name: '测试即将开始快闪', limited: { scope: 'store', period: '2026年10月30日—11月2日', startsOn: '2026-10-30', endsOn: '2026-11-02' } },
    { ...testShop, name: '测试未知年份快闪', limited: { scope: 'store', period: '9月—10月（原文未注明年份）' } },
    { ...testShop, name: '测试待核活动', operatingConfirmation: undefined, limited: { scope: 'store', period: '2026年10月25日—10月29日', startsOn: '2026-10-25', endsOn: '2026-10-29' } },
  ],
} }))
writeFileSync(resolve(target, 'public/images/places/test.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="#e4bd74"/><circle cx="300" cy="150" r="85" fill="#628875"/><text x="300" y="165" text-anchor="middle" font-size="40" fill="white">DEMO</text></svg>')
const archive = JSON.parse(readFileSync(resolve(root, '../data/rank-visit-archive.json'), 'utf8'))
const history = archive.historicalOverview
const visitHistory = {
  domainViews: history.combinedPageViews.domain,
  rankHomeViews: history.combinedPageViews.rankHome,
  totalVisitors: archive.verifiedSnapshots.busuanziVisitorCount + history.umamiAfterSnapshot.domain.visitors,
  archivedThrough: history.umamiAfterSnapshot.endAt,
}
const fixtureDirectories = empty ? {} : JSON.parse(readFileSync(resolve(target, 'src/data/shop-directories.json'), 'utf8'))
const fixtureDigest = directoryDigest(fixtureDirectories)
writeFileSync(resolve(target, 'public/fixture-directory-digest.json'), JSON.stringify(fixtureDigest))

// The board reads the same split payloads as the real build (see rank/vite.config.ts),
// so fixtures mirror those virtual modules instead of loading the production config.
const fixturePlaces = JSON.parse(readFileSync(resolve(target, 'src/data/places.json'), 'utf8'))
const fixtureUpdates = JSON.parse(readFileSync(resolve(target, 'src/data/updates.json'), 'utf8'))
const fixtureBoardUpdates = JSON.stringify(fixtureUpdates.map(update => {
  if (!update.summary) return update
  const { note: _note, ...rest } = update
  return rest
}))
writeFileSync(resolve(target, 'public/fixture-board-updates.json'), fixtureBoardUpdates)
const fixtureBoard = {
  name: 'fixture-board',
  resolveId(id) {
    if (['virtual:places-board', 'virtual:place-tags', 'virtual:board-meta'].includes(id)) return '\0' + id
  },
  load(id) {
    if (id === '\0virtual:places-board') {
      const slim = Object.fromEntries(Object.entries(fixturePlaces).map(([city, list]) => [city, list.map(place => ({ ...place, gallery: [] }))]))
      return 'export default ' + JSON.stringify(slim)
    }
    if (id === '\0virtual:place-tags') {
      const tags = Object.entries(fixturePlaces)
        .flatMap(([city, list]) => list.map(place => ({ id: place.id, name: place.name, city, tier: place.tier, order: place.order, published: place.published })))
        .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
      return 'export default ' + JSON.stringify(tags)
    }
    if (id === '\0virtual:board-meta') {
      return 'export default ' + JSON.stringify({ latestUpdateDate: fixtureUpdates.map(update => update.date).sort().at(-1) ?? null })
    }
  },
}
const fixtureData = {
  name: 'fixture-data',
  resolveId(id) { if (['virtual:cover-previews', 'virtual:directory-digest', 'virtual:visit-history'].includes(id)) return '\0' + id },
  load(id) {
    if (id === '\0virtual:cover-previews') return 'export default {}'
    if (id === '\0virtual:visit-history') return 'export default ' + JSON.stringify(visitHistory)
    if (id === '\0virtual:directory-digest') return 'export default ' + JSON.stringify(fixtureDigest)
  },
  transformIndexHtml() {
    return [
      { tag: 'meta', attrs: { name: 'directory-digest', content: '/bltbSch_201.github.io/rank/fixture-directory-digest.json' }, injectTo: 'head' },
      { tag: 'meta', attrs: { name: 'board-updates', content: '/bltbSch_201.github.io/rank/fixture-board-updates.json' }, injectTo: 'head' },
    ]
  },
}
const server = await createServer({ root: target, configFile: false, plugins: [vue(), fixtureData, fixtureBoard], base: '/bltbSch_201.github.io/rank/', server: { host: '127.0.0.1', port: empty ? 4175 : 4174, strictPort: true, fs: { allow: [root, resolve(root, '../docs'), resolve(root, '../assets')] } } })
await server.listen()
server.printUrls()
