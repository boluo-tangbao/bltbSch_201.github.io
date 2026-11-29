import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { analyticsBase, analyticsOrigin } from '../assets/js/analytics.js'

// Legacy redirects and the pilgrimage demo have no independent public pageview.
const excludedPages = new Set(['art.html', 'sports.html', 'pilgrimage.html', 'rank/route/index.html'])
const optedOut = /<meta\s+name=["']site-analytics["']\s+content=["']off["']\s*\/?\s*>/i
const bootstrap = /<script\b[^>]*\bdata-site-analytics=/i
const directSdk = /<script\b[^>]*(?:cloud\.umami\.is|data-website-id)/i

function entries(siteRoot, homeBase) {
  homeBase = homeBase.replace(/\/?$/, '/')
  const files = readdirSync(siteRoot, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
    .map(entry => relative(siteRoot, resolve(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort()
  const placeIds = files.flatMap(file => file.match(/^rank\/places\/([a-z0-9-]+)\/index\.html$/)?.[1] ?? [])
  return files.map(file => {
    const path = homeBase + file.replace(/(^|\/)index\.html$/, '$1').split('/').map(encodeURIComponent).join('/')
    const places = ['rank/index.html', 'rank/guide/index.html'].includes(file) ? placeIds.join(' ') : ''
    const afterLoad = `if(location.origin===${JSON.stringify(analyticsOrigin)}&&location.pathname.startsWith(${JSON.stringify(analyticsBase)})){addEventListener('load',()=>{import(${JSON.stringify(homeBase + 'assets/js/analytics.js')}).catch(()=>{})},{once:true})}`
    const tag = `<script data-site-analytics="${path}"${places ? ` data-analytics-places="${places}"` : ''}>${afterLoad}</script>`
    const target = resolve(siteRoot, file)
    const html = readFileSync(target, 'utf8')
    return { file, target, html, tag, excluded: excludedPages.has(file) || optedOut.test(html) }
  })
}

export function installSiteAnalytics(siteRoot, homeBase) {
  for (const { file, target, html, tag, excluded } of entries(siteRoot, homeBase)) {
    if (bootstrap.test(html) || directSdk.test(html)) throw new Error(`请由统一构建入口接入 Umami：${file}`)
    if (excluded) continue
    if (!/<\/head>/i.test(html)) throw new Error(`统计入口缺少 HTML head：${file}`)
    const existingPolicy = html.match(/<meta\s+name=["']referrer["']\s+content=["']([^"']+)/i)?.[1]
    if (existingPolicy && !['no-referrer', 'same-origin', 'origin', 'strict-origin', 'strict-origin-when-cross-origin'].includes(existingPolicy)) {
      throw new Error(`页面可能向统计服务发送完整的 Referer：${file}`)
    }
    const policy = existingPolicy ? '' : '<meta name="referrer" content="strict-origin-when-cross-origin">\n'
    writeFileSync(target, html.replace(/<\/head>/i, () => policy + tag + '\n</head>'))
  }
}

export function verifySiteAnalytics(siteRoot, homeBase) {
  const pages = entries(siteRoot, homeBase)
  for (const { file, html, tag, excluded } of pages) {
    const matches = html.match(new RegExp(bootstrap.source, 'gi')) ?? []
    if (directSdk.test(html) || matches.length !== (excluded ? 0 : 1) || (!excluded && !html.includes(tag))) {
      throw new Error(`发布页面的统计配置不正确：${file}`)
    }
  }
  readFileSync(resolve(siteRoot, 'assets/js/analytics.js'))
  return { tracked: pages.filter(page => !page.excluded).length, excluded: pages.filter(page => page.excluded).map(page => page.file) }
}
