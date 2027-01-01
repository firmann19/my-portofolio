import { watchLayout } from '@/utils/watch-layout'

/** Bagian teks dianggap terbaca setelah melewati titik ini, sebagai bagian dari tinggi layar. */
const READING_LINE = 0.55

/**
 * Mengisi garis di samping artikel dan titik tiap judulnya menurut posisi gulir, lalu melaporkan judul yang sedang
 * dibaca. Mengembalikan fungsi untuk berhenti.
 */
export function trackReading(article: HTMLElement, onHeading: (id: string) => void) {
  const track = article.querySelector<HTMLElement>('[data-part="track"]')
  const bar = article.querySelector<HTMLElement>('[data-part="bar"]')
  const body = article.querySelector<HTMLElement>('[data-part="body"]')
  const headings = [...(body?.querySelectorAll<HTMLElement>('h2') ?? [])]
  let start = 0
  let height = 1
  let screen = 0
  let limit = 0
  let marks: number[] = []

  const draw = () => {
    const scroll = window.scrollY
    // Artikel pendek tetap bisa terbaca habis, walaupun akhirnya tidak pernah naik sampai ke garis baca.
    const end = Math.max(1, Math.min(start + height - screen * READING_LINE, limit))
    const reached = Math.min(1, Math.max(0, scroll / end))
    const line = reached * height
    if (track) track.style.transform = `scaleY(${reached})`
    if (bar) bar.style.transform = `scaleX(${reached})`
    headings.forEach((heading, index) => heading.toggleAttribute('data-read', line >= marks[index] - start))
    const current = marks.findLastIndex((top) => scroll + screen * 0.3 >= top)
    onHeading(headings[current]?.id ?? '')
  }

  const refresh = () => {
    const scroll = window.scrollY
    const box = (track?.parentElement?.offsetParent ? track.parentElement : article).getBoundingClientRect()
    start = box.top + scroll
    height = box.height
    screen = window.innerHeight
    limit = document.documentElement.scrollHeight - screen
    marks = headings.map((heading) => heading.getBoundingClientRect().top + scroll + 16)
    draw()
  }

  const stopWatching = watchLayout(article, refresh)
  window.addEventListener('scroll', draw, { passive: true })
  refresh()
  return () => {
    stopWatching()
    window.removeEventListener('scroll', draw)
  }
}
