import { ref } from 'vue'
import type { Update } from '../types'

// Mirrors useDirectoryDigest: the board renders before badges and the recent-update
// list, so this payload is fetched after load instead of riding along in the entry JS.
const updates = ref<Update[]>([])
const ready = ref(false)
let started = false

function start() {
  if (started) return
  started = true
  const href = document.querySelector<HTMLMetaElement>('meta[name="board-updates"]')?.content
  if (!href) { ready.value = true; return }
  const load = () => {
    fetch(href)
      .then(response => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: Update[]) => { updates.value = data })
      .catch(() => { started = false })
      .finally(() => { ready.value = true })
  }
  const when = () => setTimeout(load, 350)
  if (document.readyState === 'complete') when()
  else window.addEventListener('load', when, { once: true })
}

export function useBoardUpdates() {
  start()
  return { updates, ready }
}
