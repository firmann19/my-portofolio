import { cursorCue } from '@/stores/cursor-cue'
import { readSpot, type Outline, type Spot } from './cursor-target'

/** Garis tengah cincin: biasa, di atas tulisan, di atas kartu tech stack, dan saat baru muncul. */
const SIZE = 30
const SIZE_TEXT = 24
const SIZE_CARD = 54
const SIZE_BORN = 16
/** Kekakuan pegas, per detik. Makin kecil makin terasa melayang: tertinggalnya sekitar 2 / FLOAT detik. */
const FLOAT = 24
const DOCK = 30
/** Pada kecepatan ini, dalam px per detik, cincin memanjang sebesar STRETCH. Lebih cepat tidak menambahnya. */
const FAST = 2600
const STRETCH = 0.3
/** Satu denyut saat ditekan: lamanya, dan sejauh apa tepinya masuk. */
const PULSE_MS = 280
const PULSE_PX = 4
/** Gulir dianggap selesai setelah tenang selama ini. */
const SCROLL_REST_MS = 140
/** Tombol bisa pindah, hilang, atau tertutup, dan kartu 3D bisa lewat, walaupun mousenya diam. */
const WATCH_MS = 150

/** Satu nilai yang mengejar tujuannya tanpa pernah melewatinya. Hitungannya eksak, jadi sama di 60 dan 144 Hz. */
interface Spring {
  value: number
  speed: number
  goal: number
}
const spring = (value: number): Spring => ({ value, speed: 0, goal: value })

function step(s: Spring, stiffness: number, dt: number) {
  const offset = s.value - s.goal
  const pull = (s.speed + stiffness * offset) * dt
  const decay = Math.exp(-stiffness * dt)
  s.value = s.goal + (offset + pull) * decay
  s.speed = (s.speed - stiffness * pull) * decay
}

function settle(s: Spring, value = s.goal) {
  s.goal = value
  s.value = value
  s.speed = 0
}

const isStill = (s: Spring) => Math.abs(s.value - s.goal) < 0.1 && Math.abs(s.speed) < 4

/**
 * Menggerakkan cincin tanpa render React. Frame hanya diminta selama ada yang bergerak, dan isi halaman tidak pernah
 * diukur di dalam frame. Mengembalikan fungsi untuk berhenti.
 */
export function trackCursor(ring: HTMLElement): () => void {
  const mouse = { x: -1, y: -1 }
  // Titik tengah, ukuran, dan sudut cincin.
  const x = spring(0)
  const y = spring(0)
  const width = spring(SIZE)
  const height = spring(SIZE)
  const radius = spring(SIZE / 2)
  const springs = [x, y, width, height, radius]

  // Transform ditulis lewat animasi yang selalu dijeda, bukan lewat style: untuk elemen yang sedang dianimasikan Chrome
  // tidak menyusun ulang semua lapisan halaman di tiap frame.
  const flight = new KeyframeEffect(ring, { transform: ['none', 'none'] }, { duration: 1, fill: 'both' })
  const animation = new Animation(flight)
  animation.pause()

  let target: Element | null = null
  let spot: Spot = { mode: 'off' }
  let card = cursorCue.card
  /** Mouse ada di jendela dan sedang dipakai; bukan keyboard atau sentuhan. */
  let present = false
  let scrolling = false
  let holding = false
  let selected = false
  let hiddenAt = -Infinity
  let pulseAt = -Infinity
  let frame = 0
  let last = 0
  let watch = 0
  let scrollTimer = 0

  const mark = (mode: string) => {
    if (ring.dataset.mode === mode) return
    const wasOff = (ring.dataset.mode ?? 'off') === 'off'
    if (mode === 'off') hiddenAt = wasOff ? hiddenAt : performance.now()
    // Muncul lagi di tempat mouse berada, bukan terbang dari tempat terakhirnya.
    else if (wasOff && performance.now() - hiddenAt > 150) {
      settle(x, mouse.x)
      settle(y, mouse.y)
      settle(width, SIZE_BORN)
      settle(height, SIZE_BORN)
      settle(radius, SIZE_BORN / 2)
    }
    ring.dataset.mode = mode
  }

  const aimCircle = (size: number) => {
    x.goal = mouse.x
    y.goal = mouse.y
    width.goal = height.goal = size
    radius.goal = size / 2
  }

  const aimOutline = (outline: Outline) => {
    // Garisnya jatuh tepat di piksel, sama seperti garis tepi yang ditindihnya.
    const snap = (value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio
    const left = snap(outline.left)
    const top = snap(outline.top)
    width.goal = snap(outline.left + outline.width) - left
    height.goal = snap(outline.top + outline.height) - top
    x.goal = left + width.goal / 2
    y.goal = top + height.goal / 2
    radius.goal = outline.radius
  }

  /** Menentukan bentuk dan tujuan cincin dari yang sedang ada di bawah mouse. */
  const aim = () => {
    const onText = spot.mode === 'text'
    const quiet = !present || spot.mode === 'off' || (selected && (holding || onText))
    card = target instanceof HTMLCanvasElement ? cursorCue.card : null
    if (card) ring.dataset.card = card
    else delete ring.dataset.card
    mark(quiet ? 'off' : card ? 'card' : spot.mode)
    if (quiet) return
    if (spot.mode === 'dock') aimOutline(spot.outline)
    else aimCircle(card ? SIZE_CARD : onText ? SIZE_TEXT : SIZE)
    if (!frame && !(springs.every(isStill) && !isPulsing())) wake()
  }

  const inspect = (next: Element | null) => {
    target = next
    // Header tidak ikut bergulir, jadi bingkainya boleh tetap.
    spot = next ? readSpot(next, !scrolling || next.closest('header') !== null) : { mode: 'off' }
    aim()
  }

  const isPulsing = (now = performance.now()) => now - pulseAt < PULSE_MS || (card !== null && cursorCue.pressed)

  const wake = () => {
    if (frame) return
    delete ring.dataset.still
    last = performance.now()
    frame = requestAnimationFrame(draw)
  }

  const draw = (now: number) => {
    frame = 0
    if (target instanceof HTMLCanvasElement && cursorCue.card !== card) aim()
    const dt = Math.min(Math.max(now - last, 0), 50) / 1000
    last = now
    const stiffness = spot.mode === 'dock' ? DOCK : FLOAT
    for (const s of springs) step(s, stiffness, dt)

    const done = springs.every(isStill) && !isPulsing(now)
    if (done) for (const s of springs) settle(s)
    paint(now)
    if (done || ring.dataset.mode === 'off') ring.dataset.still = ''
    else frame = requestAnimationFrame(draw)
  }

  const paint = (now: number) => {
    const w = width.value
    const h = height.value
    // Hanya lingkaran yang memanjang; bingkai tombol tetap tegak.
    const round = Math.max(0, 1 - (Math.max(w, h) - SIZE) / SIZE_CARD)
    const speed = Math.hypot(x.speed, y.speed)
    const stretch = Math.min(speed / FAST, 1) * STRETCH * Math.min(round, 1)
    const along = 1 + stretch
    const across = 1 - stretch * 0.6
    const cos = speed ? x.speed / speed : 1
    const sin = speed ? y.speed / speed : 0

    // Ditahan di atas kartu, cincinnya tetap mengencang sampai dilepas.
    const beat = Math.min((now - pulseAt) / PULSE_MS, 1)
    const held = card !== null && cursorCue.pressed && beat >= 0.5
    const press = (held ? 1 : Math.sin(Math.PI * Math.max(beat, 0))) * PULSE_PX
    const pressX = 1 - (press * 2) / Math.max(w, SIZE)
    const pressY = 1 - (press * 2) / Math.max(h, SIZE)

    const a = (along * cos * cos + across * sin * sin) * pressX
    const d = (along * sin * sin + across * cos * cos) * pressY
    const b = (along - across) * cos * sin
    const transform = `matrix(${a}, ${b}, ${b}, ${d}, ${x.value - w / 2}, ${y.value - h / 2})`
    flight.setKeyframes({ transform: [transform, transform] })
    write('width', w)
    write('height', h)
    write('borderRadius', radius.value)
  }

  /** Ukurannya hanya ditulis selama berubah, jadi mengikuti mouse cukup dengan transform. */
  const write = (property: 'width' | 'height' | 'borderRadius', value: number) => {
    const text = `${Number(value.toFixed(2))}px`
    if (ring.style[property] !== text) ring.style[property] = text
  }

  const leave = () => {
    present = false
    window.clearInterval(watch)
    watch = 0
    aim()
    // Mouse kembali dari arah lain, jadi cincinnya juga mulai dari sana.
    hiddenAt = -Infinity
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    // Browser juga mengirim event ini saat halaman bergeser di bawah mouse yang diam.
    if (event.clientX === mouse.x && event.clientY === mouse.y) return
    mouse.x = event.clientX
    mouse.y = event.clientY
    present = true
    if (!watch) watch = window.setInterval(onWatch, WATCH_MS)
    const next = event.target instanceof Element ? event.target : null
    if (next !== target || spot.mode === 'off') inspect(next)
    else aim()
  }

  const onWatch = () => {
    // Tombol yang baru ditekan masih mengecil sebentar, jadi belum diukur lagi.
    if (document.hidden || holding || performance.now() - pulseAt < 2 * PULSE_MS) return
    inspect(document.elementFromPoint(mouse.x, mouse.y))
  }

  const onDown = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return leave()
    if (event.button !== 0 || !present) return
    holding = true
    pulseAt = performance.now()
    if (ring.dataset.mode !== 'off') wake()
  }

  const onUp = () => {
    holding = false
    if (present) aim()
  }

  const onSelect = () => {
    selected = document.getSelection()?.isCollapsed === false
    if (present) aim()
  }

  const onKey = ({ key }: KeyboardEvent) => {
    if (key === 'Tab') leave()
  }

  const onScroll = () => {
    window.clearTimeout(scrollTimer)
    scrollTimer = window.setTimeout(() => {
      scrolling = false
      if (present) onWatch()
    }, SCROLL_REST_MS)
    if (scrolling) return
    scrolling = true
    if (present && target) inspect(target)
  }

  const root = document.documentElement
  const passive = { passive: true }
  const capture = { passive: true, capture: true }
  window.addEventListener('pointermove', onMove, passive)
  window.addEventListener('pointerdown', onDown, capture)
  window.addEventListener('pointerup', onUp, capture)
  window.addEventListener('pointercancel', onUp, capture)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('scroll', onScroll, capture)
  document.addEventListener('selectionchange', onSelect)
  root.addEventListener('pointerleave', leave)

  return () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerdown', onDown, true)
    window.removeEventListener('pointerup', onUp, true)
    window.removeEventListener('pointercancel', onUp, true)
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('scroll', onScroll, true)
    document.removeEventListener('selectionchange', onSelect)
    root.removeEventListener('pointerleave', leave)
    window.clearInterval(watch)
    window.clearTimeout(scrollTimer)
    cancelAnimationFrame(frame)
    animation.cancel()
  }
}
