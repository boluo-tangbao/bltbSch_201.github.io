import { readFile, writeFile } from 'node:fs/promises'

const branch = 'lighthouse-history'
const file = 'history.json'
const limit = 12
const [command, path] = process.argv.slice(2)
const { GH_TOKEN, GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_STEP_SUMMARY } = process.env

async function api(method, endpoint, body) {
  const response = await fetch(GITHUB_API_URL + '/repos/' + GITHUB_REPOSITORY + endpoint, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Bearer ' + GH_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
  })
  if (!response.ok) {
    const error = new Error('GitHub API ' + method + ' ' + endpoint + ' · HTTP ' + response.status)
    error.status = response.status
    throw error
  }
  return response.json()
}

async function load() {
  try {
    const result = await api('GET', '/contents/' + file + '?ref=' + branch)
    const data = JSON.parse(Buffer.from(result.content, 'base64').toString('utf8'))
    if (data.schema !== 1 || !Array.isArray(data.local) || !Array.isArray(data.online)) throw new Error('历史数据格式无效')
    return { data, sha: result.sha }
  } catch (error) {
    if (error.status !== 404) throw error
    return { data: { schema: 1, local: [], online: [] } }
  }
}

async function save(data, sha, message) {
  const content = JSON.stringify(data, null, 2) + '\n'
  if (sha) {
    await api('PUT', '/contents/' + file, { message, content: Buffer.from(content).toString('base64'), branch, sha })
    return
  }
  // Create an orphan branch on the first successful recording.
  const tree = await api('POST', '/git/trees', { tree: [{ path: file, mode: '100644', type: 'blob', content }] })
  const commit = await api('POST', '/git/commits', { message, tree: tree.sha, parents: [] })
  await api('POST', '/git/refs', { ref: 'refs/heads/' + branch, sha: commit.sha })
}

async function record(snapshot) {
  if (!snapshot.complete || snapshot.schema !== 1 || !['online', 'local'].includes(snapshot.mode)) throw new Error('拒绝归档不完整的性能报告')
  if (!/^[a-f0-9]{40}$/.test(snapshot.commit)) return '待测版本 SHA 无法确认，本次报告留在 Actions Artifacts。'
  const message = 'Record Lighthouse ' + snapshot.mode + ' ' + snapshot.commit + ' (run ' + snapshot.runId + ')'
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, sha } = await load()
    const entries = data[snapshot.mode]
    if (entries.some(item => item.runId === snapshot.runId && item.runAttempt >= snapshot.runAttempt)) return '此运行已归档。'
    data[snapshot.mode] = [snapshot, ...entries.filter(item => item.runId !== snapshot.runId)]
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, limit)
    if (!data[snapshot.mode].includes(snapshot)) return '此运行早于当前保留窗口，报告仍可从原 Actions 运行取得。'
    try {
      await save(data, sha, message)
      return '性能历史已保存到 `' + branch + '` 分支。'
    } catch (error) {
      if (![409, 422].includes(error.status) || attempt === 3) throw error
      await new Promise(done => setTimeout(done, 500 * (attempt + 1)))
    }
  }
}

if (!GH_TOKEN || !GITHUB_API_URL || !GITHUB_REPOSITORY || !path) throw new Error('缺少历史文件路径或 GitHub API 上下文')
if (command === 'read') await writeFile(path, JSON.stringify((await load()).data))
else if (command === 'record') {
  const snapshot = JSON.parse(await readFile(path, 'utf8'))
  const message = await record(snapshot)
  console.log(message)
  if (GITHUB_STEP_SUMMARY) await writeFile(GITHUB_STEP_SUMMARY, '## Lighthouse 历史\n\n' + message + '\n', { flag: 'a' })
} else throw new Error('未识别的历史操作')
