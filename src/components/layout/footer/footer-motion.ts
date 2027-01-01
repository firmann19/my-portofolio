import { LINE_RUN } from '@/config/commit-line'
import { writeSceneScroll } from '@/stores/scene-scroll'
import { onSmoothScroll } from '@/utils/scroll-frame'
import { watchLayout } from '@/utils/watch-layout'

/**
 * Menyebarkan garis di tepi atas footer mengikuti gulir, dan memberi tahu adegan 3D seberapa tinggi footer yang
 * terlihat supaya Arka berdiri di atasnya. Tanpa `animated` garisnya selalu utuh.
 */
export function trackFooter(footer: HTMLElement, animated: boolean) {
  const line = footer.querySelector<HTMLElement>('[data-part="line"]')
  let top = 0
  let height = 0
  let end = 0

  const draw = () => {
    const scroll = window.scrollY
    writeSceneScroll({ footer: Math.min(height, Math.max(0, scroll + window.innerHeight - top)) })
    // Halaman yang hampir tidak bisa digulir memakai seluruh jaraknya, jadi garisnya tidak berhenti di tengah.
    const distance = Math.min(LINE_RUN, end)
    const run = animated && distance > 0 ? Math.min(1, Math.max(0, 1 - (end - scroll) / distance)) : 1
    if (line) line.style.transform = `scaleX(${run})`
    footer.toggleAttribute('data-lit', run > 0)
  }

  const refresh = () => {
    const box = footer.getBoundingClientRect()
    top = box.top + window.scrollY
    height = box.height
    end = document.documentElement.scrollHeight - window.innerHeight
    draw()
  }

  const stopWatching = watchLayout(footer, refresh)
  const stopSmooth = onSmoothScroll(draw)
  window.addEventListener('scroll', draw, { passive: true })
  refresh()

  return () => {
    stopWatching()
    stopSmooth()
    window.removeEventListener('scroll', draw)
    writeSceneScroll({ footer: 0 })
  }
}
