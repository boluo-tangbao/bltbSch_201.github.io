import type { ObjectDirective } from 'vue'

const revealers = new WeakMap<Element, () => void>()
let observer: IntersectionObserver | undefined

// Chromium's native lookahead can cover almost the whole compact board, so the board used a
// shorter 420px rootMargin. Even that prefetched every card below the fold: on the mobile board
// it pulled 16 covers (301 KiB) before first paint while only 6 were visible. Images are revealed
// as they enter the viewport; anything further out waits for the scroll that needs it.
export const vNearbyImage: ObjectDirective<HTMLImageElement, () => void> = {
  mounted(image, { value: reveal }) {
    if (image.hasAttribute('src')) return
    if (!('IntersectionObserver' in window)) {
      reveal()
      return
    }
    observer ??= new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer?.unobserve(entry.target)
        revealers.get(entry.target)?.()
        revealers.delete(entry.target)
      }
    }, { rootMargin: '0px' })
    revealers.set(image, reveal)
    observer.observe(image)
  },
  beforeUnmount(image) {
    observer?.unobserve(image)
    revealers.delete(image)
  },
}
