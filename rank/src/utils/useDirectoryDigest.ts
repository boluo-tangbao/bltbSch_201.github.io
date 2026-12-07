import { shallowRef, type ShallowRef } from 'vue'
import type { ShopDirectoryDigest } from '../types'

// Shop data is a 58 KiB JSON asset, so it is fetched after the board paints instead of riding
// along in the first-screen bundle. Search, trip counts and compare read this ref and re-run
// once the data lands.
const digest = shallowRef<Record<string, ShopDirectoryDigest>>({})
let started = false

function start() {
  if (started) return
  started = true
  const href = document.querySelector<HTMLMetaElement>('meta[name="directory-digest"]')?.content
  if (!href) return
  const load = () => {
    fetch(href)
      .then(response => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: Record<string, ShopDirectoryDigest>) => { digest.value = data })
      .catch(() => { started = false })
  }
  // Shop data is small but competes with the first paint; start once the board is loaded.
  const when = () => setTimeout(load, 350)
  if (document.readyState === 'complete') when()
  else window.addEventListener('load', when, { once: true })
}

export function useDirectoryDigest(): ShallowRef<Record<string, ShopDirectoryDigest>> {
  start()
  return digest
}
