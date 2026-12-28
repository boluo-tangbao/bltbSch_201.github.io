import { readFileSync, existsSync, statSync } from 'node:fs'
import { resolve, relative, isAbsolute, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateBilibiliCatalog } from '../src/utils/bilibili.ts'
import { validateManualReports } from '../../scripts/refresh-rank-visits.mjs'

const TIERS = ['hang', 'top', 'above', 'npc', 'bad']
function validAliases(aliases) {
  return Array.isArray(aliases) && aliases.every(alias => typeof alias === 'string' && alias.trim() === alias && alias.length > 0 && alias.length <= 160) && new Set(aliases).size === aliases.length
}
export function validDate(value, month = false) {
  if (typeof value !== 'string' || !(month ? /^\d{4}-\d{2}(-\d{2})?$/ : /^\d{4}-\d{2}-\d{2}$/).test(value)) return false
  const full = value.length === 7 ? value + '-01' : value
  const parsed = new Date(full + 'T00:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === full
}
export function validateData(site, groups, updates, imageExists = () => true, directories = {}) {
  const errors = [], fail = (file, id, message) => errors.push(`${file} [${id ?? '?'}] ${message}`)
  if (!site || typeof site !== 'object') return ['site.json 必须是对象']
  for (const key of ['title', 'description', 'criteria']) if (typeof site[key] !== 'string' || !site[key].trim()) fail('site.json', key, '必须填写文字')
  if (typeof site.author !== 'string') fail('site.json', 'author', '必须是字符串')
  if (site.updatedAt !== null && !validDate(site.updatedAt)) fail('site.json', 'updatedAt', '必须为真实 YYYY-MM-DD 或 null')
  if (typeof site.rankWithinTier !== 'boolean') fail('site.json', 'rankWithinTier', '必须是布尔值')
  if (!Number.isInteger(site.recentDays) || site.recentDays < 0) fail('site.json', 'recentDays', '必须是非负整数')
  for (const tier of TIERS) if (typeof site.tierDescriptions?.[tier] !== 'string' || !site.tierDescriptions[tier].trim()) fail('site.json', tier, '缺少档位说明')
  const colors = site.cityColors || {}, usedColors = new Set()
  if (typeof colors !== 'object' || Array.isArray(colors)) fail('site.json', 'cityColors', '必须是城市到颜色的对象')
  else for (const [city, color] of Object.entries(colors)) {
    if (!city.trim() || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) fail('site.json', city, '城市颜色必须是 #RRGGBB')
    else if (usedColors.has(color.toLowerCase())) fail('site.json', city, '不同城市不能使用相同颜色')
    if (typeof color === 'string') usedColors.add(color.toLowerCase())
  }
  if (!groups || typeof groups !== 'object' || Array.isArray(groups)) return [...errors, 'places.json 必须是城市名称到店铺数组的对象']
  if (!Array.isArray(updates)) return [...errors, 'updates.json 必须是数组']
  const places = []
  for (const [city, entries] of Object.entries(groups)) {
    if (!city.trim() || city !== city.trim() || city.length > 80) fail('places.json', city, '城市名称须为 1–80 字且不能有首尾空格')
    if (!Array.isArray(entries)) { fail('places.json', city, '城市下必须是店铺数组'); continue }
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { fail('places.json', city, '条目必须是对象'); continue }
      for (const key of ['city', 'pros', 'cons', 'coverAlt', 'isDemo', 'video']) if (Object.hasOwn(entry, key)) fail('places.json', entry.id, key === 'city' ? 'city 已移到城市分组，请删除店铺内的 city' : key + ' 已移除，请删除此字段')
      places.push({ ...entry, city })
    }
  }
  const ids = new Set(), updateIds = new Set(), orders = new Set()
  const safeAssetPath = path => typeof path === 'string' && /^images\/places\//.test(path) && !path.split('/').some(s => !s || s === '..' || s === '.') && !/[\\?#%]/.test(path)
  const image = (path, file, id) => {
    if (!safeAssetPath(path) || !/\.(webp|png|jpe?g|avif|gif|svg)$/i.test(path)) fail(file, id, `图片必须使用 images/places/ 下的相对图片路径：${path}`)
    else if (!imageExists(path)) fail(file, id, `图片文件不存在：${path}`)
  }
  const video = (path, file, id) => {
    if (!safeAssetPath(path) || !/\.mp4$/i.test(path)) fail(file, id, `视频必须使用 images/places/ 下的 MP4 相对路径：${path}`)
    else if (!imageExists(path)) fail(file, id, `视频文件不存在：${path}`)
  }
  for (const p of places) {
    if (!p || typeof p !== 'object') { fail('places.json', '?', '条目必须是对象'); continue }
    if (typeof p.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id)) fail('places.json', p.id, 'ID 只能使用小写字母、数字和连字符')
    if (ids.has(p.id)) fail('places.json', p.id, '重复 ID'); ids.add(p.id)
    if (!TIERS.includes(p.tier)) fail('places.json', p.id, '非法档位')
    if (!Number.isFinite(p.order)) fail('places.json', p.id, 'order 必须是有限数字')
    if (p.published && site.rankWithinTier) {
      const orderKey = `${p.tier}:${p.order}`
      if (orders.has(orderKey)) fail('places.json', p.id, '同档排名的 order 不得重复')
      orders.add(orderKey)
    }
    for (const key of ['name', 'city', 'summary']) if (typeof p[key] !== 'string' || !p[key].trim()) fail('places.json', p.id, `${key} 必填`)
    if (p.published && !Object.hasOwn(colors, p.city)) fail('places.json', p.id, `请在 site.json 的 cityColors 中固定 ${p.city} 的城市颜色`)
    for (const [key, limit] of [['name', 160], ['city', 80], ['summary', 600]]) if (typeof p[key] === 'string' && p[key].length > limit) fail('places.json', p.id, `${key} 超过 ${limit} 字，无法保证导出排版`)
    for (const key of ['details']) if (typeof p[key] !== 'string') fail('places.json', p.id, `${key} 必须是字符串（可留空）`)
    for (const key of ['published']) if (typeof p[key] !== 'boolean') fail('places.json', p.id, `${key} 必须是布尔值`)
    if (!Array.isArray(p.tags) || p.tags.some(t => typeof t !== 'string')) fail('places.json', p.id, 'tags 必须是文字数组')
    if (p.aliases !== undefined && !validAliases(p.aliases)) fail('places.json', p.id, 'aliases 必须是不重复的 1–160 字别名数组，不能有首尾空格')
    if (p.changeNotice !== undefined && (!p.changeNotice || typeof p.changeNotice !== 'object' || Array.isArray(p.changeNotice) || ['title', 'summary'].some(key => typeof p.changeNotice[key] !== 'string' || !p.changeNotice[key].trim()))) fail('places.json', p.id, 'changeNotice 必须填写变化标题和说明')
    if (p.changeNotice?.ratingNote !== undefined && (typeof p.changeNotice.ratingNote !== 'string' || !p.changeNotice.ratingNote.trim())) fail('places.json', p.id, '暂定评价 ratingNote 必须为非空文字')
    if (p.visitedAt !== null && !validDate(p.visitedAt, true)) fail('places.json', p.id, 'visitedAt 必须为真实年月、日期或 null')
    if (!validDate(p.updatedAt)) fail('places.json', p.id, 'updatedAt 必须为真实 YYYY-MM-DD 日期')
    if (p.nearbyVisits !== undefined) {
      if (!Array.isArray(p.nearbyVisits)) fail('places.json', p.id, 'nearbyVisits 必须为数组')
      else for (const spot of p.nearbyVisits) {
        if (!spot || typeof spot !== 'object' || ['name', 'address', 'note'].some(key => typeof spot[key] !== 'string' || !spot[key].trim())) fail('places.json', p.id, '附近地点需要名称、地址和参观说明')
        if (spot?.theme !== undefined && !['mihoyo', 'hypergryph', 'museum'].includes(spot.theme)) fail('places.json', p.id, '附近地点主题无效')
        try { if (new URL(spot?.sourceUrl).protocol !== 'https:') throw new Error() }
        catch { fail('places.json', p.id, '附近地点需要 HTTPS 来源链接') }
      }
    }
    if (p.cover !== null) image(p.cover, 'places.json', p.id)
    if (p.coverPosition !== undefined && (!Array.isArray(p.coverPosition) || p.coverPosition.length !== 2 || p.coverPosition.some(v => !Number.isFinite(v) || v < 0 || v > 100))) fail('places.json', p.id, 'coverPosition 必须为两个 0–100 数字')
    if (!Array.isArray(p.gallery)) fail('places.json', p.id, 'gallery 必须为数组')
    else for (const g of p.gallery) {
      if (!g || typeof g !== 'object' || Array.isArray(g)) { fail('places.json', p.id, 'gallery 项必须是对象'); continue }
      if (g.type !== undefined && !['image', 'video'].includes(g.type)) fail('places.json', p.id, 'gallery type 只能是 image 或 video')
      if (g.type === 'video') video(g.src, 'places.json', p.id)
      else image(g.src, 'places.json', p.id)
      if (g.poster !== undefined) image(g.poster, 'places.json', p.id)
      if (typeof g.alt !== 'string' || !g.alt.trim()) fail('places.json', p.id, 'gallery 图片或视频需要 alt')
      if (g.group !== undefined && (typeof g.group !== 'string' || !g.group.trim())) fail('places.json', p.id, 'gallery group 必须是非空文字')
    }
    if (typeof p.location === 'string') {
      if (!p.location.trim()) fail('places.json', p.id, '地址不能为空文字，未知请填 null')
    } else if (p.location != null) {
      const l = p.location
      if (typeof l !== 'object' || !Number.isFinite(l.lat) || Math.abs(l.lat) > 85.05112878 || !Number.isFinite(l.lng) || Math.abs(l.lng) > 180 || l.coordinateSystem !== 'wgs84' || typeof l.address !== 'string') fail('places.json', p.id, 'location 需要有效的 WGS84 经纬度和 address 字符串（纬度须在地图显示范围内）')
    }
  }
  for (const u of updates) {
    if (!u || typeof u !== 'object') { fail('updates.json', '?', '更新必须为对象'); continue }
    if (typeof u.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(u.id)) fail('updates.json', u.id, '无效 ID')
    if (updateIds.has(u.id)) fail('updates.json', u.id, '重复 ID'); updateIds.add(u.id)
    if (!validDate(u.date)) fail('updates.json', u.id, 'date 必须为真实 YYYY-MM-DD 日期')
    if (!['added', 'tier-change', 'ranking-change', 'edited'].includes(u.type)) fail('updates.json', u.id, '无效更新类型')
    if (u.category !== undefined && (u.type !== 'edited' || !['content', 'gallery', 'map'].includes(u.category))) fail('updates.json', u.id, 'category 仅用于 edited，且只能是 content、gallery 或 map')
    if (typeof u.note !== 'string' || !u.note.trim()) fail('updates.json', u.id, '必须填写更新原因 note')
    if (u.summary !== undefined && (typeof u.summary !== 'string' || !u.summary.trim() || u.summary.length > 200)) fail('updates.json', u.id, 'summary 必须为 1—200 字的读者更新摘要')
    let targets = []
    if (u.type === 'tier-change') {
      if (u.placeIds !== undefined) fail('updates.json', u.id, '批量调档请使用 changes，而不是 placeIds')
      const hasLegacy = typeof u.placeId === 'string'
      if (u.changes !== undefined && !Array.isArray(u.changes)) fail('updates.json', u.id, 'changes 必须是调档数组')
      if (Array.isArray(u.changes) && hasLegacy) fail('updates.json', u.id, 'placeId 与 changes 只能填写一种')
      if (Array.isArray(u.changes)) {
        if (!u.changes.length) fail('updates.json', u.id, 'changes 至少需要一个地点')
        targets = u.changes
      } else if (hasLegacy) targets = [{ placeId: u.placeId, fromTier: u.fromTier, toTier: u.toTier }]
      else fail('updates.json', u.id, '调档记录需要 placeId 或 changes')
      for (const target of targets) {
        if (!target || typeof target !== 'object' || !TIERS.includes(target.fromTier) || !TIERS.includes(target.toTier) || target.fromTier === target.toTier) fail('updates.json', u.id, '每个调档地点都必须提供合法且不同的 fromTier/toTier')
      }
    } else {
      if (u.changes !== undefined) fail('updates.json', u.id, '新增、内容更新或调序请使用 placeIds，而不是 changes')
      if (u.fromTier !== undefined || u.toTier !== undefined) fail('updates.json', u.id, '只有调档记录可以填写 fromTier/toTier')
      const hasLegacy = typeof u.placeId === 'string'
      if (u.placeIds !== undefined && !Array.isArray(u.placeIds)) fail('updates.json', u.id, 'placeIds 必须是地点 ID 数组')
      if (Array.isArray(u.placeIds) && hasLegacy) fail('updates.json', u.id, 'placeId 与 placeIds 只能填写一种')
      if (Array.isArray(u.placeIds)) {
        if (!u.placeIds.length) fail('updates.json', u.id, 'placeIds 至少需要一个地点')
        targets = u.placeIds.map(placeId => ({ placeId }))
      } else if (hasLegacy) targets = [{ placeId: u.placeId }]
      else fail('updates.json', u.id, '更新记录需要 placeId 或 placeIds')
    }
    const targetIds = new Set()
    for (const target of targets) {
      const placeId = target?.placeId
      if (typeof placeId !== 'string' || !ids.has(placeId)) fail('updates.json', u.id, `引用了不存在的条目：${String(placeId)}`)
      if (targetIds.has(placeId)) fail('updates.json', u.id, `同一批次重复引用条目：${placeId}`)
      targetIds.add(placeId)
      const p = places.find(p => p?.id === placeId)
      if (p && validDate(p.updatedAt) && validDate(u.date) && u.date > p.updatedAt) fail('updates.json', u.id, `更新记录晚于 ${placeId} 的 updatedAt，请同步内容日期`)
    }
  }
  errors.push(...validateShopDirectories(directories, places))
  return errors
}

export function validateShopDirectories(directories, places) {
  const errors = [], fail = (id, message) => errors.push(`shop-directories.json [${id}] ${message}`)
  const object = value => value && typeof value === 'object' && !Array.isArray(value)
  const text = value => typeof value === 'string' && !!value.trim()
  const url = value => {
    try { const parsed = new URL(value); return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed : null }
    catch { return null }
  }
  const validSource = source => object(source) && text(source.label)
    && (source.providedBy === undefined || source.providedBy === 'user')
    && (source.url === undefined
      ? source.providedBy === 'user' && text(source.dateLabel) && source.date === undefined
      : !!url(source.url))
  if (!object(directories)) return ['shop-directories.json 必须是地点 ID 到店单的对象']
  const ids = new Set(places.map(place => place.id))
  for (const [id, directory] of Object.entries(directories)) {
    if (!ids.has(id)) fail(id, '引用了不存在的地点')
    if (!object(directory)) { fail(id, '店单必须是对象'); continue }
    if (!text(directory.area)) fail(id, '需要填写区域')
    if (directory.notice !== undefined && !text(directory.notice)) fail(id, '店单提示须为非空文字')
    if (!validDate(directory.checkedAt)) fail(id, 'checkedAt 必须是真实 YYYY-MM-DD 日期')
    if (!Array.isArray(directory.shops) || !directory.shops.length) { fail(id, 'shops 必须是非空店铺数组'); continue }
    const names = new Set()
    for (const shop of directory.shops) {
      if (!object(shop)) { fail(id, '店铺必须是对象'); continue }
      for (const key of ['name', 'note']) if (!text(shop[key])) fail(id, `店铺 ${key} 必填`)
      if (shop.aliases !== undefined && !validAliases(shop.aliases)) fail(id, `${shop.name} aliases 必须是不重复的 1–160 字别名数组，不能有首尾空格`)
      if (shop.floor !== undefined && !text(shop.floor)) fail(id, `${shop.name} 未知楼层请省略 floor`)
      if (shop.description !== undefined && !text(shop.description)) fail(id, `${shop.name} 简介须为非空文字`)
      if (shop.hostShop !== undefined) {
        const host = directory.shops.find(candidate => candidate?.name === shop.hostShop)
        if (!text(shop.hostShop) || shop.limited?.scope !== 'theme' || !host || host === shop || host.limited) fail(id, `${shop.name} 店内主题须关联本商圈独立的常设店铺`)
        else if (host.status === 'closed' && shop.status !== 'closed') fail(id, `${shop.name} 所在店铺已停业，不能仍展示当前店内主题`)
      }
      if (names.has(shop.name)) fail(id, `店名重复：${shop.name}`)
      names.add(shop.name)
      if (!['recent', 'listed', 'older', 'unverified', 'closed'].includes(shop.status)) fail(id, `${shop.name} 核实状态无效`)
      if (shop.operatingConfirmation !== undefined && !['official-listing', 'user-confirmed'].includes(shop.operatingConfirmation)) fail(id, `${shop.name} 营业确认依据无效`)
      if (shop.operatingConfirmation === 'user-confirmed' && !shop.sources?.some(source => source.providedBy === 'user')) fail(id, `${shop.name} 用户确认须保留用户来源`)
      if (shop.evidenceLabel !== undefined && (shop.evidenceLabel !== '可能营业' || shop.status === 'closed' || shop.accounts?.length || shop.operatingConfirmation)) fail(id, `${shop.name} 可能营业标签仅适用于未确认营业的线索`)
      if (shop.pendingReview !== undefined) {
        const review = shop.pendingReview
        if (shop.status === 'closed' || shop.accounts?.length || shop.operatingConfirmation) fail(id, `${shop.name} 待核分组仅适用于未确认营业的线索`)
        if (!object(review) || !['history', 'verification'].includes(review.category)) fail(id, `${shop.name} 待核分组无效`)
        else if (review.category === 'history' && (!url(review.sourceUrl) || !shop.sources?.some(source => source.url === review.sourceUrl))) fail(id, `${shop.name} 探店攻略历史必须引用已有营业／位置来源`)
        else if (review.category === 'verification' && review.sourceUrl !== undefined) fail(id, `${shop.name} 待验证分组不能混填历史来源`)
      }
      if (shop.closesOn !== undefined && (!validDate(shop.closesOn) || shop.limited)) fail(id, shop.name + ' 常设店末日须为有效日期且不能兼有限时档期')
      if (shop.limited !== undefined) {
        const limited = shop.limited
        if (!object(limited) || !['store', 'theme'].includes(limited.scope) || !text(limited.period)) fail(id, `${shop.name} 限时信息须注明 store/theme 范围与非空档期 period`)
        else {
          for (const key of ['startsOn', 'endsOn']) if (limited[key] !== undefined && !validDate(limited[key])) fail(id, `${shop.name} 限时 ${key} 必须是真实 YYYY-MM-DD 日期；未知年份请仅填 period`)
          if (validDate(limited.startsOn) && validDate(limited.endsOn) && limited.startsOn > limited.endsOn) fail(id, `${shop.name} 限时开始日期不能晚于结束日期`)
          if (validDate(limited.endsOn) && limited.endsOn < directory.checkedAt && shop.status !== 'closed') fail(id, `${shop.name} 已结束的限时条目必须标为 closed，仅留档`)
        }
      }
      if (shop.inactive !== undefined) {
        if (!object(shop.inactive) || !['closed', 'relocated', 'renovation', 'unconfirmed'].includes(shop.inactive.reason) || !text(shop.inactive.history)) fail(id, `${shop.name} 停止营业记录需要有效原因及非空营业历史`)
        if (shop.status !== 'closed') fail(id, `${shop.name} 停止营业记录必须与当前营业列表分开（status: closed）`)
        if (shop.limited?.scope === 'theme') fail(id, `${shop.name} 主题结束不能当作整店停止营业`)
      }
      if (shop.kind !== undefined && !text(shop.kind)) fail(id, `${shop.name} 主营必须为非空文字`)
      if (shop.kindSources !== undefined) {
        if (!text(shop.kind) || !Array.isArray(shop.kindSources) || !shop.kindSources.length) fail(id, `${shop.name} 主营依据需要非空主营与来源数组`)
        else for (const source of shop.kindSources) {
          if (!validSource(source)) fail(id, `${shop.name} 主营依据需要名称与 HTTPS 链接；用户文字来源须标明提供者及确认时间`)
        }
      }
      if (!Array.isArray(shop.sources) || !shop.sources.length) fail(id, `${shop.name} 缺少核对依据`)
      else for (const source of shop.sources) {
        if (!validSource(source)) { fail(id, `${shop.name} 依据需要名称与 HTTPS 链接；用户文字来源须标明提供者及确认时间`); continue }
        if (source.date !== undefined && (!validDate(source.date) || source.date > directory.checkedAt)) fail(id, `${shop.name} 来源日期无效或晚于核对日期`)
        if (source.dateLabel !== undefined && (!text(source.dateLabel) || source.date !== undefined)) fail(id, `${shop.name} 来源时间范围必须是非空文字，且不能与 date 同时填写`)
      }
      if (shop.accounts !== undefined) {
        if (!Array.isArray(shop.accounts) || !shop.accounts.length) { fail(id, `${shop.name} 无账号时请省略 accounts`); continue }
        const accounts = new Set()
        for (const account of shop.accounts) {
          if (!object(account)) { fail(id, `${shop.name} 账号必须是对象`); continue }
          const parsed = url(account.url)
          const correctHost = account.platform === 'xiaohongshu' ? parsed && ['www.xiaohongshu.com', 'xiaohongshu.com'].includes(parsed.hostname) && /^\/user\/profile\/[a-z0-9]+\/?$/.test(parsed.pathname)
            : account.platform === 'douyin' ? parsed && ['www.douyin.com', 'douyin.com'].includes(parsed.hostname) && /^\/user\/[A-Za-z0-9_-]+\/?$/.test(parsed.pathname) : false
          if (!text(account.name) || !correctHost || !['store', 'brand'].includes(account.scope) || (account.handle !== undefined && !text(account.handle))) fail(id, `${shop.name} 账号只能填写小红书或抖音主页，并注明店铺号或品牌号`)
          if (accounts.has(account.url)) fail(id, `${shop.name} 账号重复`)
          accounts.add(account.url)
        }
      }
    }
  }
  return errors
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url)), data = {}
  try {
    for (const name of ['site', 'places', 'updates', 'shop-directories', 'bilibili-videos']) {
      try { data[name] = JSON.parse(readFileSync(resolve(root, `src/data/${name}.json`), 'utf8')) }
      catch (error) { throw new Error(`${name}.json 无法解析：${error.message}`) }
    }
    const publicRoot = resolve(root, 'public')
    const readJson = file => JSON.parse(readFileSync(resolve(root, file), 'utf8'))
    validateManualReports(readJson('../data/rank-visit-archive.json').manualUmamiReports ?? {}, readJson('visit-handoff.json'))
    const errors = validateData(data.site, data.places, data.updates, path => {
      const target = resolve(publicRoot, path), rel = relative(publicRoot, target)
      return !rel.startsWith('..') && !isAbsolute(rel) && existsSync(target) && statSync(target).isFile() && !!extname(target)
    }, data['shop-directories'])
    errors.push(...validateBilibiliCatalog(data['bilibili-videos'], Object.values(data.places).flat().map(p => p.id)))
    if (errors.length) throw new Error(errors.join('\n'))
    console.log(`数据校验通过：${Object.values(data.places).reduce((n, entries) => n + entries.length, 0)} 个条目，${data.updates.length} 条更新。`)
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
