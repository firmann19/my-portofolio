import { writeProjectWindow, writeSceneScroll } from '@/stores/scene-scroll'
import { onSmoothScroll } from '@/utils/scroll-frame'
import { watchLayout } from '@/utils/watch-layout'

/** Tombol yang sedekat ini dengan tepi kanan jendela, dalam px, tidak boleh tertutup tangan Arka. */
const EDGE = 28
/** Tombol geser setinggi gambarnya dan bening; yang terlihat hanya lingkarannya. */
const CONTROLS = 'button:not([aria-hidden]), button[aria-hidden] > span, a'

/** Memberi tahu adegan 3D letak jendela proyek: tepinya saat section ini diam, dan geserannya selama digulir. */
export function trackProjects(section: HTMLElement, frame: HTMLElement) {
  let start = 0
  let pending = 0

  /** use-section-views.ts menulis opacity-nya pada event yang sama, jadi dibaca sesudahnya. */
  const readShown = () => {
    pending = 0
    writeSceneScroll({ projectsShown: section.style.opacity === '' ? 1 : Number(section.style.opacity) })
  }

  const draw = () => {
    writeSceneScroll({ projects: start - window.scrollY })
    pending ||= requestAnimationFrame(readShown)
  }

  const refresh = () => {
    const top = section.getBoundingClientRect().top
    const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    start = top + window.scrollY - header
    const box = frame.getBoundingClientRect()
    const rest = header - top
    const busy = [...frame.querySelectorAll(CONTROLS)]
      .map((control) => control.getBoundingClientRect())
      .filter(({ right, width }) => width > 0 && right > box.right - EDGE)
      .map(({ top: from, bottom: to }) => [Math.round(from + rest), Math.round(to + rest)] as const)
    writeProjectWindow({
      right: Math.round(box.right),
      top: Math.round(box.top + rest),
      bottom: Math.round(box.bottom + rest),
      busy,
    })
    draw()
  }

  const stopWatching = watchLayout(section, refresh)
  const observer = new ResizeObserver(refresh)
  observer.observe(frame)
  const stopSmooth = onSmoothScroll(draw)
  window.addEventListener('scroll', draw, { passive: true })
  refresh()

  return () => {
    stopWatching()
    observer.disconnect()
    stopSmooth()
    cancelAnimationFrame(pending)
    window.removeEventListener('scroll', draw)
  }
}
