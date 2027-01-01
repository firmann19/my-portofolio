import { LINE_RUN } from '@/config/commit-line'
import { watchLayout } from '@/utils/watch-layout'

/** Titik baca di awal bagian ini dan di ujung halaman, sebagai bagian dari tinggi layar. */
const READING_START = 0.5
const READING_END = 0.95
/** Benda masuk dari tepi bawah layar dan sampai di tempatnya setelah naik sejauh ini (bagian tinggi layar). */
const ENTER_SPAN = 0.22
const LIFT = 48
/** Garis dari tahap terakhir turun ke footer selama sejauh ini, dalam px, tepat sebelum garis di footer menyebar. */
const TAIL_SPAN = 45
/** Jarak gulir, dalam px, sampai penutup di belakang judul terlihat penuh. */
const COVER_SPAN = 32

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeOut = (value: number) => 1 - (1 - value) ** 3

/**
 * Memberi tahu tahap yang sedang dibaca (0 formulir, 1 dan seterusnya tahap kerja) dan mengangkat isinya saat
 * masuk layar. Ukuran hanya dibaca saat tata letak berubah; selama menggulir yang ditulis cuma transform dan opacity.
 */
export function trackContact(section: HTMLElement, animated: boolean, onStepChange: (step: number) => void) {
  const cover = section.querySelector<HTMLElement>('[data-part="cover"]')
  const tail = section.querySelector<HTMLElement>('[data-part="tail"]')
  const elements = [...section.querySelectorAll<HTMLElement>('[data-part="rise"]')]
  let tops: number[] = []
  let start = 0
  let end = 0
  let viewport = 0
  let reported = -1
  let settled = false

  const measure = () => {
    const scroll = window.scrollY
    viewport = window.innerHeight
    // Induknya yang diukur, karena benda ini sendiri sedang digeser.
    tops = elements.map((element) => (element.parentElement ?? element).getBoundingClientRect().top + scroll)
    start = section.getBoundingClientRect().top + scroll - 64
    end = document.documentElement.scrollHeight - viewport
  }

  const draw = () => {
    const scroll = window.scrollY
    // Bagian ini ada di ujung halaman, jadi titik bacanya turun supaya tahap terakhir tetap kebagian.
    const progress = clamp((scroll - start) / Math.max(1, end - start))
    const reading = scroll + viewport * (READING_START + (READING_END - READING_START) * progress)
    const step = Math.max(0, tops.findLastIndex((top) => top <= reading))
    if (step !== reported) {
      reported = step
      onStepChange(step)
    }
    if (cover) cover.style.opacity = String(clamp((scroll - start) / COVER_SPAN))
    if (!animated) return

    const visible = start - scroll < viewport
    if (!visible && settled) return
    settled = !visible
    if (tail) tail.style.transform = `scaleY(${clamp(1 - (end - LINE_RUN - scroll) / TAIL_SPAN)})`
    elements.forEach((element, index) => {
      const entered = Math.max(clamp((viewport + scroll - tops[index]) / (viewport * ENTER_SPAN)), clamp(progress * 5 - 4))
      const lift = 1 - easeOut(entered)
      element.style.transform = lift === 0 ? '' : `translate3d(0, ${lift * LIFT}px, 0)`
      element.style.opacity = entered === 1 ? '' : String(clamp(entered * 1.6))
    })
  }

  const refresh = () => {
    settled = false
    measure()
    draw()
  }

  const stopWatching = watchLayout(section, refresh)
  window.addEventListener('scroll', draw, { passive: true })
  refresh()

  return () => {
    stopWatching()
    window.removeEventListener('scroll', draw)
    for (const element of [cover, tail, ...elements]) element?.removeAttribute('style')
  }
}
