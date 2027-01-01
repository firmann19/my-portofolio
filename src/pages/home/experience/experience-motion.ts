import { watchLayout } from '@/utils/watch-layout'

/** Titik baca, sebagai bagian dari tinggi layar. Ujung garis tembaga ada di sini, dan turun sedikit menjelang akhir. */
const READING_LINE = 0.54
/** Batasnya dalam px, supaya di layar yang tinggi pekerjaan pertama tetap terbaca dulu setelah menu diklik. */
const READING_MAX = 520
/** Pekerjaan terakhir sudah aktif selama ini (bagian tinggi layar) sebelum section mulai memudar. */
const LAST_HOLD = 0.18
/** Kartu mulai masuk dari tepi bawah layar dan rebah rata setelah naik sejauh ini (bagian tinggi layar). */
const ENTER_SPAN = 0.4
/** Jarak gulir, dalam px, saat fokus berpindah dari satu kartu ke kartu berikutnya. */
const FOCUS_SPAN = 140
/** Tinggi bagian penutup yang memudar di bawah judul. Samakan dengan .heading-cover di src/styles/index.css. */
const COVER_FADE = 24

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeOut = (value: number) => 1 - (1 - value) ** 3

interface Row {
  /** Batas ruas garis dan kartunya, dalam px dari atas dokumen. */
  lineTop: number
  lineHeight: number
  top: number
  bottom: number
  node: number
  slot: HTMLElement
  line: HTMLElement
  card: HTMLElement
  veil: HTMLElement | null
  edge: HTMLElement | null
}

/** Saat halaman digulir sampai `scroll`, garis sudah sampai di `node`. Keduanya dalam px dari atas dokumen. */
interface Mark {
  scroll: number
  node: number
}

const find = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)

/**
 * Menggerakkan garis karier dan kartunya mengikuti gulir. Ukuran hanya dibaca saat tata letak berubah;
 * selama menggulir yang ditulis cuma transform dan opacity. Tanpa fungsi ini (atau dengan reduced motion)
 * semua kartu tampil penuh dan garisnya utuh.
 */
export function trackExperience(section: HTMLElement, animated: boolean, onIndexChange: (index: number) => void) {
  const heading = find(section, 'heading')
  const cover = find(section, 'cover')
  const elements = [...section.querySelectorAll<HTMLElement>('[data-row]')]
  let rows: Row[] = []
  let marks: Mark[] = []
  let coverBottom = 0
  let end = 0
  let viewport = 0
  let reported = -1
  let settled = false

  const measure = () => {
    const scroll = window.scrollY
    viewport = window.innerHeight
    end = section.getBoundingClientRect().bottom + scroll
    if (heading && cover) {
      coverBottom = (parseFloat(getComputedStyle(heading).top) || 0) + cover.offsetHeight
    }
    rows = elements.flatMap((element) => {
      const slot = find(element, 'slot')
      const line = find(element, 'line')
      const card = find(element, 'card')
      const node = find(element, 'node')
      if (!slot || !line || !card || !node) return []
      const box = slot.getBoundingClientRect()
      const lineTop = element.getBoundingClientRect().top + scroll
      return {
        lineTop,
        lineHeight: line.offsetHeight,
        top: box.top + scroll,
        bottom: box.bottom + scroll,
        node: box.top + scroll + node.offsetTop + node.offsetHeight / 2,
        slot,
        line,
        card,
        veil: find(element, 'veil'),
        edge: find(element, 'edge'),
      }
    })
    marks = plan(section.getBoundingClientRect().top + scroll)
  }

  /**
   * Biasanya sebuah titik aktif saat melewati titik baca. Di layar yang tinggi pekerjaan terakhir baru sampai di sana
   * setelah section berakhir, jadi waktunya dimajukan dan yang di tengah dibagi rata.
   */
  const plan = (top: number): Mark[] => {
    const line = Math.min(viewport * READING_LINE, READING_MAX)
    const start = top - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
    // Sedikit lebih awal, supaya pembulatan posisi gulir tidak menyisakan titik terakhir.
    const finish = end - viewport - 4
    const last = finish - Math.min(viewport * LAST_HOLD, (finish - start) / 3)
    const count = rows.filter(({ edge }) => edge).length
    return rows.map(({ node }, index) => {
      const latest = index < count ? start + ((last - start) * index) / Math.max(1, count - 1) : finish
      return { node, scroll: index === 0 || finish <= start ? node - line : Math.min(node - line, latest) }
    })
  }

  /** Letak ujung garis pada posisi gulir ini. */
  const readAt = (scroll: number) => {
    const next = marks.findIndex((mark) => mark.scroll > scroll)
    if (next > 0) {
      const from = marks[next - 1]
      const to = marks[next]
      return from.node + ((scroll - from.scroll) / (to.scroll - from.scroll)) * (to.node - from.node)
    }
    const mark = next === 0 ? marks[0] : marks[marks.length - 1]
    return mark ? mark.node + scroll - mark.scroll : scroll
  }

  const draw = () => {
    const scroll = window.scrollY
    const reading = readAt(scroll)
    const jobs = rows.filter(({ edge }) => edge)
    const index = Math.max(0, jobs.findLastIndex(({ node }) => node <= reading))
    if (index !== reported) {
      reported = index
      onIndexChange(index)
    }
    if (!animated || rows.length === 0) return

    // Di luar layar cukup digambar sekali, supaya keadaan akhirnya benar setelah lompatan jauh.
    const visible = rows[0].lineTop - scroll < viewport && rows[rows.length - 1].bottom - scroll > 0
    if (!visible && settled) return
    settled = !visible

    // Penutupnya hanya ada selama kartu lewat, supaya karakter 3D di belakang judul tidak ikut tertutup.
    let covering = 0
    rows.forEach((row, position) => {
      const top = row.top - scroll
      const bottom = row.bottom - scroll
      const next = jobs[position + 1]
      const arrive = position === 0 ? 1 : clamp((reading - row.node) / FOCUS_SPAN + 0.5)
      const depart = next ? clamp((reading - next.node) / FOCUS_SPAN + 0.5) : 0
      const back = 1 - Math.min(arrive, 1 - depart)
      // Baris terakhir sudah harus sampai saat ujung section terlihat, karena sesudah itu isinya memudar.
      const entered = clamp((viewport - top) / Math.min(viewport * ENTER_SPAN, end - row.top))
      const lift = 1 - easeOut(entered)
      const leaving = clamp((coverBottom - top) / (bottom - top))

      row.line.style.transform = `scaleY(${clamp((reading - row.lineTop) / row.lineHeight)})`
      row.slot.toggleAttribute('data-lit', row.node <= reading)
      if (row.edge) {
        const tilt = leaving * 12 - lift * 22
        const scale = 1 - back * 0.03 - lift * 0.05
        row.card.style.transform = `perspective(1000px) translate3d(0, ${lift * 64}px, 0) rotateX(${tilt}deg) scale(${scale})`
        row.edge.style.opacity = String(1 - back)
      } else {
        row.card.style.transform = `translate3d(0, ${lift * 40}px, 0)`
      }
      const gone = clamp((coverBottom - bottom) / COVER_FADE)
      row.card.style.opacity = String(clamp(entered * 3) * (1 - gone))
      if (row.veil) row.veil.style.opacity = String(back)
      covering = Math.max(
        covering,
        Math.min(clamp((coverBottom - top) / COVER_FADE), clamp((bottom - coverBottom) / COVER_FADE + 2)),
      )
    })
    if (cover) cover.style.opacity = String(covering)
  }

  const refresh = () => {
    settled = false
    measure()
    draw()
  }

  const stopWatching = watchLayout(section, refresh)
  window.addEventListener('scroll', draw, { passive: true })
  if (animated) section.dataset.animated = ''
  refresh()

  return () => {
    stopWatching()
    window.removeEventListener('scroll', draw)
    delete section.dataset.animated
    cover?.removeAttribute('style')
    for (const { slot, line, card, veil, edge } of rows) {
      slot.removeAttribute('data-lit')
      for (const element of [line, card, veil, edge]) element?.removeAttribute('style')
    }
  }
}
