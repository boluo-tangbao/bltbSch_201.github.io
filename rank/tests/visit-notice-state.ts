import { readFileSync } from 'node:fs'
import { visitNotices } from '../src/utils/visitNotices'
import { visitNoticeStorageKey } from '../src/utils/visitNoticeSeen'

const directories = JSON.parse(readFileSync(new URL('../src/data/shop-directories.json', import.meta.url), 'utf8'))
const localStorage = Object.entries(directories).map(([id, directory]) => ({
  name: visitNoticeStorageKey(id),
  value: JSON.stringify(visitNotices(directory as Parameters<typeof visitNotices>[0])),
}))

// General task flows represent returning visitors. Notice-specific tests start fresh.
export function seenVisitNotices(url: string | string[]) {
  const urls = Array.isArray(url) ? url : [url]
  return { cookies: [], origins: urls.map(item => ({ origin: new URL(item).origin, localStorage })) }
}
