import { execFileSync, spawn } from 'node:child_process'
import { appendFile, mkdir, mkdtemp, readdir, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { devices, lighthouseConfig, pages } from './config.mjs'
import { readJson, summarize } from './report.mjs'

const require = createRequire(import.meta.url)
const [flag, address, ...extra] = process.argv.slice(2)
if (extra.length || (flag && (flag !== '--online' || !address))) {
  throw new Error('用法：node scripts/lighthouse/run.mjs [--online https://站点基址/]')
}
const mode = flag ? 'online' : 'local'
const root = resolve('test-results/lighthouse')
await mkdir(root, { recursive: true })
const output = process.env.LHCI_OUTPUT_DIR ? resolve(process.env.LHCI_OUTPUT_DIR) : await mkdtemp(join(root, 'run-'))
if (process.env.LHCI_OUTPUT_DIR) await mkdir(output, { recursive: true })
const startedAt = new Date().toISOString()
const metadata = {
  mode, startedAt,
  runId: process.env.LHCI_DEPLOY_RUN_ID ?? process.env.GITHUB_RUN_ID ?? startedAt,
  runAttempt: Number(process.env.LHCI_DEPLOY_RUN_ATTEMPT ?? process.env.GITHUB_RUN_ATTEMPT ?? 1),
  workflowCommit: process.env.LHCI_WORKFLOW_COMMIT ?? process.env.GITHUB_SHA,
  runner: (process.env.ImageOS ?? process.platform) + '-' + process.arch,
  chrome: process.env.LHCI_BROWSER_VERSION || 'Chrome（版本见原始报告）',
  network: mode === 'local' ? 'loopback-only-v1' : 'public-network-v1',
  runUrl: process.env.GITHUB_RUN_ID
    ? process.env.GITHUB_SERVER_URL + '/' + process.env.GITHUB_REPOSITORY + '/actions/runs/' + process.env.GITHUB_RUN_ID : undefined,
}
const versionPattern = /^[a-f0-9]{40}$/

function runLhci(cli, command, cwd, device) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [cli, command, '--config=lighthouserc.json'], {
      cwd, stdio: 'inherit', windowsHide: true, env: { ...process.env, LHCI_DEVICE: device.id },
    })
    child.once('error', fail)
    child.once('close', (code, signal) => {
      if (code === 0) done()
      else fail(new Error('lhci ' + command + ' 执行失败（' + (signal ?? code) + '）'))
    })
  })
}

async function deployedVersion(baseUrl) {
  const url = new URL('lighthouse-version.json?audit=' + Date.now(), baseUrl)
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000) })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('无法读取部署版本（HTTP ' + response.status + '）')
  const { commit } = await response.json()
  if (!versionPattern.test(commit)) throw new Error('部署版本文件缺少有效 Commit SHA')
  return commit
}

async function checkRoute({ url }) {
  const response = await fetch(url, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(15000) })
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('HTTP ' + response.status + '，预期为 HTML 页面')
  }
}

let server
let history
let targets = pages
const errors = []
const notes = []
try {
  const packageFile = require.resolve('@lhci/cli/package.json')
  const lhci = require(packageFile)
  metadata.lhci = lhci.version
  const cli = resolve(dirname(packageFile), lhci.bin.lhci)

  let base = address
  if (mode === 'local') {
    const { previewBase, previewServer } = await import('../preview-site.mjs')
    server = await previewServer(0)
    base = 'http://127.0.0.1:' + server.address().port + previewBase
    metadata.commit = process.env.LHCI_COMMIT_SHA || execFileSync('git',
      ['-c', 'safe.directory=' + process.cwd().replaceAll('\\', '/'), 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    if (!versionPattern.test(metadata.commit)) throw new Error('本地产物缺少有效 Commit SHA')
    metadata.mapConfigured = process.env.LHCI_MAP_CONFIGURED === 'true'
    if (process.env.LHCI_CHECK_BUILD === 'true') {
      const marker = readJson(resolve('_site/lighthouse-version.json'))
      if (marker.commit !== metadata.commit) throw new Error('Pages 产物的 SHA 与待测提交不一致')
    }
    if (!metadata.mapConfigured) notes.push('本地榜单构建未注入百度地图部署配置。')
  }
  const baseUrl = new URL(base)
  if (mode === 'online' && baseUrl.protocol !== 'https:') throw new Error('线上 Pages 基址必须使用 HTTPS')
  if (!baseUrl.pathname.endsWith('/')) baseUrl.pathname += '/'
  metadata.site = mode === 'local' ? baseUrl.pathname : baseUrl.href
  targets = pages.map(page => ({ ...page, url: new URL(page.path, baseUrl).href }))
  if (mode === 'online') {
    metadata.commit = await deployedVersion(baseUrl)
    if (!metadata.commit) notes.push('已发布站点缺少版本文件，本次保留报告，待测 SHA 暂无法核实。')
  }

  const historyPath = process.env.LHCI_HISTORY_FILE
  if (historyPath && existsSync(historyPath)) history = readJson(historyPath)
  else if (historyPath) notes.push('历史读取失败，查看工作流的读取步骤。')
  const checks = await Promise.allSettled(targets.map(checkRoute))
  const available = targets.filter(({ url }, index) => {
    const result = checks[index]
    if (result.status === 'fulfilled') return true
    errors.push(url + ' 路由检查失败 · ' + result.reason.message)
    return false
  })

  if (available.length) for (const device of devices) {
    const cwd = join(output, device.id)
    const raw = join(cwd, '.lighthouseci')
    await mkdir(cwd, { recursive: true })
    await writeFile(join(cwd, 'lighthouserc.json'), JSON.stringify(lighthouseConfig(available.map(target => target.url), mode), null, 2))
    try {
      await runLhci(cli, 'collect', cwd, device)
    } catch (error) {
      errors.push(device.name + ' ' + error.message)
    }
    if (!existsSync(raw)) continue
    if ((await readdir(raw)).some(file => /^lhr-.*\.json$/.test(file))) {
      try {
        await runLhci(cli, 'assert', cwd, device)
      } catch (error) {
        errors.push(device.name + ' ' + error.message)
      }
    }
    await rename(raw, join(cwd, 'reports'))
  }
  if (mode === 'online') {
    const initialCommit = metadata.commit
    metadata.commit = null
    const finalCommit = await deployedVersion(baseUrl)
    if (initialCommit === finalCommit) metadata.commit = finalCommit
    else errors.push('审计期间线上部署版本发生改变，请重新运行。')
  }
} catch (error) {
  errors.push(error.message + (error.cause ? ' · ' + error.cause.message : ''))
} finally {
  server?.close()
}

const { text, incomplete, snapshot, diagnostics } = summarize(output, targets, metadata, errors, notes, history, process.env.LHCI_PR_BASE)
const complete = !incomplete && !errors.length
await Promise.all([
  writeFile(join(output, 'summary.md'), text),
  writeFile(join(output, 'snapshot.json'), JSON.stringify({ ...snapshot, complete }, null, 2) + '\n'),
  writeFile(join(output, 'diagnostics.json'), JSON.stringify(diagnostics, null, 2) + '\n'),
  ...(process.env.GITHUB_STEP_SUMMARY ? [appendFile(process.env.GITHUB_STEP_SUMMARY, text + '\n')] : []),
])
console.log('Lighthouse 报告位于 ' + output)
if (!complete) {
  console.error(errors.join('\n') || '缺少有效报告或指标，请检查 Lighthouse 输出。')
  process.exitCode = 1
}
