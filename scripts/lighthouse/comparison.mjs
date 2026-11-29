import { regression } from './config.mjs'

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const profileLabels = {
  mode: '测试环境', runner: '操作系统／运行器', browser: '浏览器类型或主版本',
  lighthouse: 'Lighthouse 版本', lhci: 'LHCI 版本', site: '站点基址',
  network: '网络策略', runs: '运行次数', settings: '设备或节流设置', map: '百度地图构建配置',
}

const exceeds = (current, baseline, { relative, absolute, direction = 1 }) => {
  const change = direction * (current - baseline)
  return change > (relative ?? 0) * baseline + 1e-9 && change > (absolute ?? 0) + 1e-9
}

export function compareRow(snapshot, key, history, prBase) {
  const row = snapshot.rows[key]
  if (!snapshot.commit) return { note: '待测版本 SHA 无法确认' }
  const previous = (history?.[snapshot.mode] ?? [])
    .filter(item => item.runId !== snapshot.runId && item.startedAt < snapshot.startedAt && item.rows[key])
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  if (!previous.length) return { note: '尚无此页面和设备的历史记录' }

  const references = prBase ? previous.filter(item => item.commit === prBase) : previous
  if (!references.length) return { note: '未找到 PR 基准提交 ' + prBase.slice(0, 12) }
  const differences = item => Object.keys(row.profile).filter(field =>
    JSON.stringify(item.rows[key].profile[field]) !== JSON.stringify(row.profile[field]))
  const compatible = references.filter(item => !differences(item).length)
  if (!compatible.length) {
    return { note: '与 ' + references[0].commit.slice(0, 12) + ' 不可比（' +
      differences(references[0]).map(field => profileLabels[field] ?? field).join('、') + '）' }
  }

  const reference = compatible[0]
  // Anchor PR deltas at the exact base and use earlier compatible main runs for confirmation.
  const stable = previous.filter(item => item.startedAt <= reference.startedAt && !differences(item).length)
    .slice(0, regression.window)
  const delta = {}
  const alerts = []
  for (const [metric, threshold] of Object.entries(regression.thresholds)) {
    const current = row.values[metric]
    const base = reference.rows[key].values[metric]
    const samples = stable.map(item => item.rows[key].values[metric])
    if (!Number.isFinite(current) || !Number.isFinite(base)) continue
    delta[metric] = current - base
    if (samples.length >= regression.minBaselines && samples.every(Number.isFinite) &&
        exceeds(current, median(samples), threshold) &&
        samples.filter(value => exceeds(current, value, threshold)).length > samples.length / 2) {
      alerts.push(metric)
    }
  }
  return { reference, delta, alerts, samples: stable.length }
}
