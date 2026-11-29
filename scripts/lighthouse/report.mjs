import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { devices, metrics, numberOfRuns, resourceMetrics, transferBudgets } from './config.mjs'
import { compareRow, median } from './comparison.mjs'

export const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const escape = value => String(value).replaceAll('|', '\\|').replaceAll('<', '&lt;').replace(/\s+/g, ' ')
const kib = bytes => (bytes / 1024).toFixed(1)
const timedOut = report => report.runWarnings?.some(warning =>
  warning.startsWith('The page loaded too slowly to finish within the time limit.'))
const metricLabels = Object.fromEntries([...metrics, ...resourceMetrics].map(({ key, label }) => [key, label]))
const formatters = Object.fromEntries(metrics.map(({ key, format }) => [key, format]))
const measure = Object.fromEntries(metrics.map(({ key, id }) => [key, key === 'performance'
  ? report => {
    const score = report.categories?.performance?.score
    return Number.isFinite(score) ? Math.round(score * 100) : NaN
  }
  : report => report.audits?.[id]?.numericValue]))

function loadReports(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(file => /^lhr-\d+(?:-\d+)?\.json$/.test(file))
    .map(file => ({ file, html: existsSync(join(dir, file.replace(/\.json$/, '.html'))), report: readJson(join(dir, file)) }))
}

function runValues(report) {
  const resources = new Map(report.audits?.['resource-summary']?.details?.items.map(row => [row.resourceType, row]))
  return {
    ...Object.fromEntries(Object.entries(measure).map(([key, get]) => [key, get(report)])),
    ...Object.fromEntries(resourceMetrics.map(({ key, type }) => [key,
      resources.get(type)?.[key === 'requests' ? 'requestCount' : 'transferSize']])),
  }
}

function runProfile(report, metadata, target) {
  const { formFactor, throttling, throttlingMethod, screenEmulation, emulatedUserAgent } = report.configSettings
  const { mode, runner, site, network, lhci } = metadata
  const host = report.environment?.hostUserAgent ?? ''
  const browser = host.match(/(?:HeadlessChrome|Chrome|Edg)\/\d+/g)?.at(-1) ?? host
  return {
    mode, runner, browser, site, network, lhci, lighthouse: report.lighthouseVersion, runs: numberOfRuns,
    ...(mode === 'local' && ['rank/', 'rank/guide/'].includes(target.path) && { map: metadata.mapConfigured }),
    settings: { formFactor, throttling, throttlingMethod, screenEmulation, emulatedUserAgent },
  }
}

function findings(report) {
  return Object.values(report.audits).flatMap(audit => {
    const items = audit.details?.items
    if (!Array.isArray(items) || !items.length) return []
    const savingsMs = Math.max(0, ...Object.values(audit.metricSavings ?? {}), audit.details?.overallSavingsMs ?? 0)
    const savingsBytes = audit.details?.overallSavingsBytes ?? items.reduce((sum, item) => sum + (item.wastedBytes ?? 0), 0)
    const layout = ['layout-shifts', 'cls-culprits-insight'].includes(audit.id)
    if (!layout && (audit.score === null || audit.score >= 1 || (!savingsMs && !savingsBytes))) return []
    return [{ id: audit.id, title: audit.title, display: audit.displayValue, savingsMs, savingsBytes }]
  }).sort((a, b) => b.savingsMs - a.savingsMs || b.savingsBytes - a.savingsBytes).slice(0, 6)
}

function diagnostic(report, file, values) {
  const items = report.audits['site-lcp-resource'].details?.items ?? []
  const node = items.find(item => item.type === 'node')
  const url = items.find(item => item.type === 'url')?.value
  const requests = report.audits['network-requests']?.details?.items ?? []
  const external = requests.filter(item => /^https?:/.test(item.url) && new URL(item.url).origin !== new URL(report.requestedUrl).origin)
  const fields = ({ url, statusCode, transferSize, resourceType }) => ({ url, statusCode, transferSize, resourceType })
  return {
    file, testedAt: report.fetchTime, values, benchmarkIndex: report.environment?.benchmarkIndex,
    lcp: { selector: node?.selector, label: node?.nodeLabel, url, transferSize: requests.find(item => item.url === url)?.transferSize },
    findings: findings(report),
    largestRequests: [...requests].sort((a, b) => b.transferSize - a.transferSize).slice(0, 5).map(fields),
    externalRequests: external.map(fields),
  }
}

function targetWarnings(values, budget) {
  const warnings = metrics.filter(({ key, assertion, target }) => assertion === 'minScore'
    ? values[key] < target * 100 : values[key] > target).map(({ label }) => label)
  for (const [key, max] of Object.entries(budget ?? {})) {
    const units = key === 'requests' ? 1 : 1024
    if (values[key] > max * units) warnings.push(metricLabels[key] + '预算')
  }
  return warnings
}

function describeDelta(result) {
  if (!result.reference) return result.note
  const changes = Object.entries(result.delta).map(([key, value]) => {
    const formatted = key === 'total' ? kib(Math.abs(value)) + ' KiB' : formatters[key](Math.abs(value))
    return metricLabels[key] + ' ' + (value < 0 ? '−' : value > 0 ? '+' : '') + formatted
  })
  return result.reference.commit.slice(0, 12) + ' · ' + changes.join('、') +
    '（' + result.samples + ' 次独立基线' + (result.alerts.length ? '；⚠ ' + result.alerts.map(key => metricLabels[key]).join('、') + '回退' : '') + '）'
}

export function summarize(output, targets, metadata, errors = [], notes = [], history, prBase) {
  const snapshot = { schema: 1, ...metadata, rows: {} }
  const rows = []
  const details = []
  const diagnostics = {}
  for (const device of devices) {
    const reports = loadReports(join(output, device.id, 'reports'))
    const groups = Map.groupBy(reports, item => item.report.requestedUrl)
    for (const target of targets) {
      const key = device.id + ':' + target.path
      const entries = groups.get(target.url) ?? []
      const valid = entries.filter(({ html, report }) => html && !report.runtimeError && !timedOut(report) &&
        report.configSettings?.formFactor === device.id && report.finalDisplayedUrl === target.url &&
        report.audits?.['site-lcp-resource']?.scoreDisplayMode === 'informative')
        .map(item => ({ ...item, values: runValues(item.report), profile: runProfile(item.report, metadata, target) }))
        .filter(item => Object.values(item.values).every(Number.isFinite))
      const label = device.name + ' · ' + target.name
      const cells = [device.name, target.name, target.path || '/', valid.length + '/' + numberOfRuns]
      if (entries.length !== numberOfRuns || valid.length !== numberOfRuns ||
          new Set(valid.map(item => JSON.stringify(item.profile))).size !== 1) {
        const timeouts = entries.filter(({ report }) => timedOut(report)).length
        const status = timeouts ? '采集超时 ×' + timeouts : '检测不完整'
        rows.push([...cells, ...Array(metrics.length + resourceMetrics.length).fill('—'), status, '—'])
        continue
      }
      const values = Object.fromEntries(Object.keys(valid[0].values).map(metric => [metric, median(valid.map(item => item.values[metric]))]))
      const row = { values, profile: valid[0].profile }
      snapshot.rows[key] = row
      diagnostics[key] = valid.map(({ report, file, values }) => diagnostic(report, file, values))
      const result = compareRow(snapshot, key, history, prBase)
      const warnings = targetWarnings(values, transferBudgets[metadata.mode][target.path]?.[device.id])
      if (warnings.length || result.alerts?.length) {
        const message = label + ' · ' + [warnings.join('、'), result.alerts?.map(key => metricLabels[key] + '回退').join('、')]
          .filter(Boolean).join('；')
        console.log((process.env.GITHUB_ACTIONS === 'true' ? '::warning::' : '⚠ ') + message)
      }
      const representative = [...diagnostics[key]].sort((a, b) => a.values.lcp - b.values.lcp)[Math.floor(numberOfRuns / 2)]
      const { lcp } = representative
      const resource = lcp.url ? new URL(lcp.url, target.url) : null
      const resourceLabel = resource ? (resource.origin === new URL(target.url).origin ? resource.pathname : resource.href) : '—'
      const externalCount = median(diagnostics[key].map(run => run.externalRequests.length))
      const issues = representative.findings.slice(0, 3).map(item => item.title + (item.display ? '（' + item.display + '）' : ''))
      details.push('| ' + [label, lcp.label || lcp.selector || '—', resourceLabel, externalCount, issues.join('、') || '—'].map(escape).join(' | ') + ' |')
      rows.push([...cells, ...metrics.map(({ key }) => formatters[key](values[key])),
        ...resourceMetrics.map(({ key }) => key === 'requests' ? values[key] : kib(values[key])),
        warnings.join('、') || '—', describeDelta(result)])
    }
  }
  const planned = devices.length * targets.length
  const completed = Object.keys(snapshot.rows).length
  const versions = [...new Set(Object.values(snapshot.rows).map(row => row.profile.lighthouse))].join('、')
  const lines = [
    '## Lighthouse CI · ' + (metadata.mode === 'local' ? '本地构建产物' : '线上 Pages'), '',
    '- 测试时间（UTC） ' + metadata.startedAt,
    '- 待测版本 `' + (metadata.commit ?? '未知') + '` · 工作流提交 `' + (metadata.workflowCommit ?? '本机') + '`' +
      (prBase ? ' · PR 基准 `' + prBase + '`' : ''),
    '- 环境 ' + [metadata.runner, metadata.chrome, 'Lighthouse ' + (versions || '未知'), 'LHCI ' + (metadata.lhci ?? '未知')].join(' · '),
    '- 站点 ' + escape(metadata.site ?? '未知') + ' · ' + escape(metadata.network), '',
    '有效组合 **' + completed + '/' + planned + '**。各项为 ' + numberOfRuns + ' 次冷加载的独立中位数。传输量单位 KiB。', '',
    '| 设备 | 页面 | 路径 | 有效运行 | ' + [...metrics, ...resourceMetrics].map(metric => metric.label).join(' | ') + ' | 目标或预算警告 | 历史变化 |',
    '| ' + Array(6 + metrics.length + resourceMetrics.length).fill('---').join(' | ') + ' |',
    ...rows.map(row => '| ' + row.map(escape).join(' | ') + ' |'),
    '', '### LCP 元素及主要诊断', '',
    '元素与诊断取 LCP 居中的那次运行。外部请求数为三次中位数，详细 URL、状态及传输量见 `diagnostics.json`。', '',
    '| 设备和页面 | LCP 元素 | 对应资源 | 外部请求 | Lighthouse 诊断 |',
    '| --- | --- | --- | ---: | --- |', ...details,
  ]
  if (notes.length) lines.push('', ...notes.map(note => '- ' + escape(note)))
  if (errors.length) lines.push('', '### 执行错误', '', ...errors.map(error => '- ' + escape(error)))
  if (completed < planned) lines.push('', '检测不完整。检查导航、设备设置、原始报告和 Lighthouse 日志。')
  lines.push('', '三次 HTML、JSON、LHCI 断言、详细诊断和快照位于本次报告附件。', '')
  return { text: lines.join('\n'), incomplete: completed < planned, snapshot, diagnostics }
}
