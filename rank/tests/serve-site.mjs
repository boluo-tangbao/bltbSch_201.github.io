import { existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { previewServer, previewBase } from '../../scripts/preview-site.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const repo = resolve(root, '..')
const siteIndex = resolve(repo, '_site/index.html')
const distIndex = resolve(root, 'dist/index.html')

// Browser tests exercise the assembled site because the ranking build expects
// the shared site console assets that live outside rank/dist.
function siteIsStale() {
  if (!existsSync(siteIndex)) return true
  if (!existsSync(distIndex)) return false
  return statSync(distIndex).mtimeMs > statSync(siteIndex).mtimeMs
}

if (siteIsStale()) {
  console.log('测试用完整站点缺失或落后于 rank/dist，先运行 assemble-site…')
  const result = spawnSync(process.execPath, ['scripts/assemble-site.mjs'], { cwd: repo, stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const port = Number(process.env.PREVIEW_PORT || 4173)
await previewServer(port)
console.log('站点预览：http://127.0.0.1:' + port + previewBase)
