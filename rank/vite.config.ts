import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve } from 'node:path'
import { directoryDigest } from './scripts/directory-digest.mjs'
import { routeCatalog } from './scripts/route-catalog.mjs'
import { fillHomeCityLinks, fillHomeLatestEvent } from '../scripts/home-city-links.mjs'
import { filterPlaces, flattenPlaces } from './src/utils/model.ts'
import { boardViewKey, compactCardSizes, comfortableCardSizes, previewSources, storedFiltersKey, type Preview } from './src/utils/imageSources.ts'
import type { PlacesByCity } from './src/types'

const digestId = '\0virtual:directory-digest'
const routeCatalogId = '\0virtual:route-catalog'
const digestMark = '__DIRECTORY_DIGEST_URL__'
const directoryDigestPlugin: Plugin = {
  name: 'directory-digest',
  resolveId(id: string) {
    if (id === 'virtual:directory-digest') return digestId
    if (id === 'virtual:route-catalog') return routeCatalogId
  },
  load(id: string) {
    if (id === routeCatalogId) {
      const places = fileURLToPath(new URL('./src/data/places.json', import.meta.url))
      const directories = fileURLToPath(new URL('./src/data/shop-directories.json', import.meta.url))
      this.addWatchFile(places); this.addWatchFile(directories)
      return `export default ${JSON.stringify(routeCatalog(JSON.parse(readFileSync(places, 'utf8')), JSON.parse(readFileSync(directories, 'utf8'))))}`
    }
    if (id !== digestId) return
    return `export default ${digestJson()}`
  },
  // The digest only feeds search, trip counts and compare. Ship it as a JSON asset fetched
  // after load so the 58 KiB of shop data stays out of the first-screen bundle.
  transformIndexHtml: {
    order: 'post' as const,
    handler() {
      return [{ tag: 'meta', attrs: { name: 'directory-digest', content: digestMark }, injectTo: 'head' as const }]
    },
  },
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (!request.url?.endsWith('/data/directory-digest.json')) return next()
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(digestJson())
    })
  },
  closeBundle() {
    const outDir = fileURLToPath(new URL('./dist/', import.meta.url))
    if (!existsSync(outDir)) return
    const json = digestJson()
    const name = `directory-digest-${createHash('sha256').update(json).digest('hex').slice(0, 8)}.json`
    const target = resolve(outDir, 'data')
    if (!existsSync(target)) mkdirSync(target, { recursive: true })
    writeFileSync(resolve(target, name), json)
    const href = `${rankBase}data/${name}`
    const pages = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? pages(resolve(dir, entry.name)) : entry.name === 'index.html' ? [resolve(dir, entry.name)] : [])
    for (const page of pages(outDir)) {
      const html = readFileSync(page, 'utf8')
      if (!html.includes(digestMark)) continue
      writeFileSync(page, html.replaceAll(digestMark, href))
    }
  },
}

function digestJson() {
  const file = fileURLToPath(new URL('./src/data/shop-directories.json', import.meta.url))
  return JSON.stringify(directoryDigest(JSON.parse(readFileSync(file, 'utf8'))))
}

const boardPlacesId = '\0virtual:places-board'
const tagPlacesId = '\0virtual:place-tags'
const boardPlaces: Plugin = {
  name: 'board-places',
  resolveId(id: string) {
    if (id === 'virtual:places-board') return boardPlacesId
    if (id === 'virtual:place-tags') return tagPlacesId
  },
  load(id: string) {
    if (id !== boardPlacesId && id !== tagPlacesId) return
    const file = fileURLToPath(new URL('./src/data/places.json', import.meta.url))
    this.addWatchFile(file)
    const groups = JSON.parse(readFileSync(file, 'utf8')) as PlacesByCity
    if (id === tagPlacesId) {
      // The header's falling tags only need identity, label, city, tier and order.
      const tags = Object.entries(groups).flatMap(([city, list]) => list.map(place => ({ id: place.id, name: place.name, city, tier: place.tier, order: place.order, published: place.published })))
        .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
      return `export default ${JSON.stringify(tags)}`
    }
    // Galleries are 70 KiB of the board's place data and only render in the deferred
    // detail and export panels, which load the full records themselves.
    const slim = Object.fromEntries(Object.entries(groups).map(([city, list]) => [city, list.map(place => ({ ...place, gallery: [] }))]))
    return `export default ${JSON.stringify(slim)}`
  },
}

const boardMetaId = '\0virtual:board-meta'
const boardUpdatesMark = '__BOARD_UPDATES_URL__'
function boardUpdatesJson() {
  const file = fileURLToPath(new URL('./src/data/updates.json', import.meta.url))
  const updates = JSON.parse(readFileSync(file, 'utf8')) as Array<Record<string, unknown> & { summary?: string }>
  // The board only shows two entries and one badge label per card, so long notes stay
  // in the updates page bundle instead of the first-screen payload.
  return JSON.stringify(updates.map(update => {
    if (!update.summary) return update
    const { note: _note, ...rest } = update
    return rest
  }))
}

// Badges and the recent-update list are not needed for the first paint. Fetch them as
// JSON after load, like the shop digest, so updates data stays out of the entry bundle.
const boardUpdates: Plugin = {
  name: 'board-updates',
  resolveId(id: string) {
    if (id === 'virtual:board-meta') return boardMetaId
  },
  load(id: string) {
    if (id !== boardMetaId) return
    const file = fileURLToPath(new URL('./src/data/updates.json', import.meta.url))
    this.addWatchFile(file)
    const updates = JSON.parse(readFileSync(file, 'utf8')) as Array<{ date: string }>
    return `export default ${JSON.stringify({ latestUpdateDate: updates.map(update => update.date).sort().at(-1) ?? null })}`
  },
  transformIndexHtml: {
    order: 'post' as const,
    handler(_html, context) {
      if (relative(homeRoot, context.filename).split('\\').join('/') !== 'rank/index.html') return
      return [{ tag: 'meta', attrs: { name: 'board-updates', content: boardUpdatesMark }, injectTo: 'head' as const }]
    },
  },
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (!request.url?.endsWith('/data/board-updates.json')) return next()
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(boardUpdatesJson())
    })
  },
  closeBundle() {
    const outDir = fileURLToPath(new URL('./dist/', import.meta.url))
    const page = resolve(outDir, 'index.html')
    if (!existsSync(page)) return
    const json = boardUpdatesJson()
    const name = `board-updates-${createHash('sha256').update(json).digest('hex').slice(0, 8)}.json`
    const target = resolve(outDir, 'data')
    if (!existsSync(target)) mkdirSync(target, { recursive: true })
    writeFileSync(resolve(target, name), json)
    const html = readFileSync(page, 'utf8')
    if (!html.includes(boardUpdatesMark)) return
    writeFileSync(page, html.replaceAll(boardUpdatesMark, `${rankBase}data/${name}`))
  },
}

const visitHistoryId = 'virtual:visit-history'
const visitHistoryPlugin: Plugin = {
  name: 'public-visit-history',
  resolveId(id) {
    if (id === visitHistoryId) return '\0' + id
  },
  load(id) {
    if (id !== '\0' + visitHistoryId) return
    const file = fileURLToPath(new URL('../data/rank-visit-archive.json', import.meta.url))
    this.addWatchFile(file)
    const archive = JSON.parse(readFileSync(file, 'utf8')) as typeof import('../data/rank-visit-archive.json')
    const history = archive.historicalOverview
    // Readers get five plain totals; the per-source breakdown stays build-side in the archive.
    return `export default ${JSON.stringify({
      domainViews: history.combinedPageViews.domain,
      rankHomeViews: history.combinedPageViews.rankHome,
      totalVisitors: archive.verifiedSnapshots.busuanziVisitorCount + history.umamiAfterSnapshot.domain.visitors,
      archivedThrough: history.umamiAfterSnapshot.endAt,
    })}`
  },
}

const rankBase = process.env.SITE_BASE || '/bltbSch_201.github.io/rank/'
const homeBase = rankBase.replace(/rank\/$/, '')
const homeRoot = fileURLToPath(new URL('../', import.meta.url))
const placeFile = resolve(homeRoot, 'rank/src/data/places.json')
const previewFile = resolve(homeRoot, 'rank/src/data/media-previews.json')
function coversForBoard() {
  const groups = JSON.parse(readFileSync(placeFile, 'utf8')) as PlacesByCity
  const previews = JSON.parse(readFileSync(previewFile, 'utf8')) as Record<string, Preview>
  const places = filterPlaces(flattenPlaces(groups)).filter(place => place.cover)
  return { places, previews }
}

const coverPreviews: Plugin = {
  name: 'board-cover-previews',
  resolveId(id) { if (id === 'virtual:cover-previews') return '\0virtual:cover-previews' },
  load(id) {
    if (id !== '\0virtual:cover-previews') return
    this.addWatchFile(placeFile)
    this.addWatchFile(previewFile)
    const { places, previews } = coversForBoard()
    const covers = Object.fromEntries(places.flatMap(({ cover }) => {
      const preview = cover && previews[cover]
      return cover && preview ? [[cover, { tiny: preview.tiny, medium: preview.medium, small: preview.small, large: preview.large }]] : []
    }))
    return `export default ${JSON.stringify(covers)}`
  },
  transformIndexHtml: {
    order: 'post',
    handler(html, context) {
      if (relative(homeRoot, context.filename).split('\\').join('/') !== 'rank/index.html') return
      const { places, previews } = coversForBoard()
      const byCity = Object.fromEntries([...new Set(['', ...places.map(place => place.city)])].flatMap(city => {
        const cover = places.find(place => !city || place.city === city)?.cover
        return cover && previews[cover] ? [[city, previewSources(rankBase, cover, previews[cover]).srcset]] : []
      }))
      // Fragments and saved filters are only available in the browser. Skip
      // routes whose first card cannot be inferred before the app loads.
      const script = `<script>(() => {
        if (location.hash && location.hash !== '#/') return;
        const params = new URLSearchParams(location.search);
        let filters = { city: params.get('city') || '', tag: params.get('tag') || '', query: params.get('q') || '' };
        let view;
        try {
          view = localStorage.getItem(${JSON.stringify(boardViewKey)});
          if (!['filters', 'city', 'tag', 'q'].some(key => params.has(key))) {
            const saved = JSON.parse(localStorage.getItem(${JSON.stringify(storedFiltersKey)}) || '{}') || {};
            for (const key of Object.keys(filters)) if (typeof saved[key] === 'string') filters[key] = saved[key];
          }
        } catch {}
        if (filters.tag || filters.query.trim()) return;
        const covers = ${JSON.stringify(byCity).replaceAll('<', '\\u003c')};
        if (!Object.hasOwn(covers, filters.city)) return;
        const link = document.createElement('link');
        if (!('imageSrcset' in link)) return;
        link.rel = 'preload';
        link.as = 'image';
        link.fetchPriority = 'high';
        link.imageSizes = view === 'comfortable' || (view !== 'compact' && params.get('city')?.trim())
          ? ${JSON.stringify(comfortableCardSizes)} : ${JSON.stringify(compactCardSizes)};
        link.imageSrcset = covers[filters.city];
        document.head.append(link);
      })();</script>`
      return html.replace(/(?=<script type="module"[^>]+src=)|(?=<\/head>)/, () => script + '\n')
    },
  },
}
const homeFiles = new Set([
  'index.html', 'culture.html', 'sports.html', 'art.html', 'anime.html', 'travel.html', 'activities.html',
  'hangzhou-travel.html', 'lanzhou-travel.html', 'lanzhou-day-story.html', 'japan-travel.html',
  'short-trips.html',
  'privacy.html',
  'guangzhou-travel.html',
])
const mimeTypes: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.gif': 'image/gif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.geojson': 'application/geo+json', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac' }

// Vite serves the rank app; also serve the existing personal site at its real URL.
const personalSitePreview = {
  name: 'personal-site-preview',
  apply: 'serve' as const,
  configureServer(server: import('vite').ViteDevServer) {
    server.middlewares.use((request, response, next) => {
      let pathname: string
      try { pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname) }
      catch { return next() }
      const rankFile = pathname.slice(rankBase.length)
      // Generated filenames include a content hash; edits get a new URL.
      if (pathname.startsWith(rankBase) && /^images\/previews\/[a-f0-9]{20}-(160|320|640|1280|pixel|character)\.webp$/.test(rankFile)) {
        const target = resolve(homeRoot, 'rank/public', rankFile)
        if (!existsSync(target)) return next()
        response.setHeader('Content-Type', 'image/webp')
        response.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        createReadStream(target).on('error', () => response.destroy()).pipe(response)
        return
      }
      const duplicateHome = `${rankBase}${homeBase.replace(/^\//, '')}`
      if (homeBase !== '/' && pathname === duplicateHome) {
        response.writeHead(302, { Location: homeBase }); response.end(); return
      }
      if (!pathname.startsWith(homeBase) || pathname.startsWith(rankBase)) return next()
      const file = pathname.slice(homeBase.length) || 'index.html'
      if (!homeFiles.has(file) && !/^images\/(?!anime\/events\/).+\.(webp|gif|png|jpe?g|svg)$/i.test(file) && !/^assets\/.+\.(css|js|json|geojson|webp|gif|png|jpe?g|mp4|svg|mp3|m4a|wav|ogg|flac)$/i.test(file)) return next()
      const target = resolve(homeRoot, file), relativePath = relative(homeRoot, target)
      if (relativePath.startsWith('..') || isAbsolute(relativePath) || !existsSync(target)) return next()
      response.setHeader('Content-Type', mimeTypes[extname(target)] || 'application/octet-stream')
      response.setHeader('Cache-Control', 'no-cache')
      if (file === 'index.html') {
        const html = fillHomeCityLinks(readFileSync(target, 'utf8'), JSON.parse(readFileSync(resolve(homeRoot, 'rank/src/data/places.json'), 'utf8')), rankBase)
        const manifest = resolve(homeRoot, 'assets/generated/activities/manifest.json')
        const latestEvent = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8'))[0] : undefined
        response.end(fillHomeLatestEvent(html, latestEvent))
        return
      }
      createReadStream(target).on('error', () => response.destroy()).pipe(response)
    })
  },
}

// These two portraits are always above the fold: discover them before Vue runs.
const criticalPortraits = {
  name: 'critical-portrait-preload',
  transformIndexHtml(_html: string, context: { filename: string }) {
    const filename = context.filename.replaceAll('\\', '/')
    const file = filename.endsWith('/guide/index.html') ? 'pixel-aqua-profile.webp'
      : filename.endsWith('/qa/index.html') ? 'pixel-deepseek-profile.webp' : null
    const manifest = fileURLToPath(new URL('./src/data/portrait-previews.json', import.meta.url))
    if (!file || !existsSync(manifest)) return []
    const portraits = JSON.parse(readFileSync(manifest, 'utf8')) as Record<string, string>
    return portraits[file] ? [{ tag: 'link', attrs: { rel: 'preload', as: 'image', href: `${rankBase}${portraits[file]}`, fetchpriority: 'high' }, injectTo: 'head' as const }] : []
  },
}

// Inject after Vite rewrites HTML assets: this shared script lives outside rank/.
const siteConsole = {
  name: 'shared-site-console',
  transformIndexHtml: {
    order: 'post' as const,
    handler() {
      return [
        { tag: 'link', attrs: { rel: 'stylesheet', href: `${homeBase}assets/css/site-console.css?v=14`, 'data-site-console-style': '' }, injectTo: 'head' as const },
        { tag: 'script', attrs: { src: `${homeBase}assets/js/site-console.js?v=20`, defer: true }, injectTo: 'body' as const },
      ]
    },
  },
}

// Every entry ships several render-blocking stylesheets, and the display font is only
// discovered after the biggest one is parsed — that chain is the longest fetch path.
// Coalesce one entry's stylesheets into a single request and preload the font up front.
const entryStyles = {
  name: 'entry-style-coalesce',
  enforce: 'post' as const,
  closeBundle() {
    if (process.env.SKIP_ENTRY_CSS_MERGE === '1') return
    const outDir = fileURLToPath(new URL('./dist/', import.meta.url))
    const assetsDir = resolve(outDir, 'assets')
    if (!existsSync(assetsDir)) return
    const linkPattern = /<link rel="stylesheet" crossorigin href="([^"]*\/assets\/([^"/]+\.css))">/g
    const pages = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? pages(resolve(dir, entry.name)) : entry.name === 'index.html' ? [resolve(dir, entry.name)] : [])
    for (const page of pages(outDir)) {
      const html = readFileSync(page, 'utf8')
      const linked = [...html.matchAll(linkPattern)].filter(match => existsSync(resolve(assetsDir, match[2])))
      if (linked.length < 2) continue
      const css = linked.map(match => readFileSync(resolve(assetsDir, match[2]), 'utf8')).join('\n')
      const name = `styles-${createHash('sha256').update(css).digest('hex').slice(0, 8)}.css`
      writeFileSync(resolve(assetsDir, name), css)
      const href = linked[0][1].replace(/[^/]+$/, name)
      const fonts = [...new Set([...css.matchAll(/url\(([^)]*\/assets\/[^)]+\.woff2)\)/g)].map(match => match[1].replace(/^["']|["']$/g, '')))]
      const preload = fonts.map(url => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${url}">`).join('\n')
      let merged = false
      writeFileSync(page, html.replace(linkPattern, (tag, _url, base) => {
        if (!linked.some(match => match[2] === base)) return tag
        if (merged) return ''
        merged = true
        return `${preload}${preload ? '\n' : ''}<link rel="stylesheet" crossorigin href="${href}">`
      }))
    }
  },
}

export default defineConfig({
  plugins: [personalSitePreview, criticalPortraits, coverPreviews, vue(), siteConsole, directoryDigestPlugin, visitHistoryPlugin, boardUpdates, boardPlaces, entryStyles],
  base: rankBase,
  build: {
    // The decorative falling tags only mount on wide pointer devices, but every entry would
    // preload their Matter physics chunk — including phones that never use it.
    modulePreload: { resolveDependencies: (_id, deps) => deps.filter(dep => !dep.includes('tagPhysics')) },
    rolldownOptions: {
      output: {
        // Keep Matter (and the shared helpers rolldown likes to merge into that chunk) out of
        // the shared graph, so any entry that imports model/shopDirectory doesn't fetch it.
        advancedChunks: { groups: [{ name: 'tagPhysics', test: /[\\/]src[\\/]utils[\\/]tagPhysics\.ts/ }] },
      },
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        guide: fileURLToPath(new URL('./guide/index.html', import.meta.url)),
        route: fileURLToPath(new URL('./route/index.html', import.meta.url)),
        qa: fileURLToPath(new URL('./qa/index.html', import.meta.url)),
        updates: fileURLToPath(new URL('./updates/index.html', import.meta.url)),
      },
    },
  },
})
