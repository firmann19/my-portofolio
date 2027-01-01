import { useEffect, useRef } from 'react'
import type { Theme } from '@/config/theme'

interface Dot {
  x: number
  y: number
  radius: number
  opacity: number
  /** Kecepatan dalam px per detik. */
  vx: number
  vy: number
}

/** Bidang persegi berisi titik. Layar yang lebih besar dari bidang diisi dengan mengulangnya. */
interface Field {
  size: number
  dots: Dot[]
}

const AREA_PER_DOT = 9000
const MAX_DOTS = 400
const MAX_DPR = 2
const FRAME_MS = 1000 / 30
/** Titik berpindah sisi di luar layar supaya tidak tampak terpotong. */
const EDGE = 2
const MIN_RADIUS = 0.5
const MAX_RADIUS = 1.4
/** Jumlah ukuran titik yang disiapkan. Selisih antar ukuran di bawah 0,1 px, jadi tidak terlihat. */
const STAMP_SIZES = 12
/** Pergeseran di dalam satu piksel, per sumbu. Tanpa ini titik kecil menjadi kabur atau bergerak patah-patah. */
const STAMP_SHIFTS = 4

const COLORS: Record<Theme, { fill: string; opacity: number }> = {
  dark: { fill: '#e2e8f0', opacity: 1 },
  light: { fill: '#64748b', opacity: 0.6 },
}

function createField(): Field {
  const size = Math.max(screen.width, screen.height, innerWidth, innerHeight)
  const count = Math.min(MAX_DOTS, Math.round(size ** 2 / AREA_PER_DOT))
  const dots = Array.from({ length: count }, () => {
    // Titik yang dekat lebih besar, lebih jelas, dan lebih cepat. Kebanyakan titik jauh.
    const depth = Math.random() ** 2
    return {
      x: Math.random() * size,
      y: Math.random() * size,
      radius: MIN_RADIUS + depth * (MAX_RADIUS - MIN_RADIUS),
      opacity: 0.18 + depth * 0.42,
      vx: (Math.random() - 0.5) * 3,
      vy: -(1.5 + depth * 5),
    }
  })
  return { size, dots }
}

function moveDots({ size, dots }: Field, seconds: number) {
  for (const dot of dots) {
    dot.x = (dot.x + dot.vx * seconds + size) % size
    dot.y = (dot.y + dot.vy * seconds + size) % size
  }
}

/** Titik siap cap: satu kolom per ukuran, satu baris per pergeseran di dalam piksel. */
interface Stamps {
  sheet: HTMLCanvasElement
  /** Sisi satu kotak dalam piksel kanvas. */
  cell: number
  dpr: number
}

/**
 * Menggambar ratusan lingkaran dengan arc() di setiap frame membebani GPU sampai seluruh halaman tersendat.
 * Lingkarannya cukup dibuat sekali, lalu dicap tepat di piksel kanvas supaya tetap tajam.
 */
function createStamps(theme: Theme, dpr: number): Stamps {
  const cell = Math.ceil(MAX_RADIUS * dpr) * 2 + 4
  const sheet = document.createElement('canvas')
  sheet.width = cell * STAMP_SIZES
  sheet.height = cell * STAMP_SHIFTS * STAMP_SHIFTS
  const context = sheet.getContext('2d')
  if (context) {
    context.fillStyle = COLORS[theme].fill
    for (let i = 0; i < STAMP_SIZES; i++) {
      const radius = MIN_RADIUS + (i / (STAMP_SIZES - 1)) * (MAX_RADIUS - MIN_RADIUS)
      for (let shift = 0; shift < STAMP_SHIFTS * STAMP_SHIFTS; shift++) {
        const x = i * cell + cell / 2 + ((shift % STAMP_SHIFTS) + 0.5) / STAMP_SHIFTS
        const y = shift * cell + cell / 2 + (Math.floor(shift / STAMP_SHIFTS) + 0.5) / STAMP_SHIFTS
        context.beginPath()
        context.arc(x, y, radius * dpr, 0, Math.PI * 2)
        context.fill()
      }
    }
  }
  return { sheet, cell, dpr }
}

function drawDots(context: CanvasRenderingContext2D, { size, dots }: Field, stamps: Stamps, opacity: number) {
  const { clientWidth: width, clientHeight: height } = context.canvas
  const { sheet, cell, dpr } = stamps
  context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  for (const dot of dots) {
    context.globalAlpha = dot.opacity * opacity
    const column = Math.round(((dot.radius - MIN_RADIUS) / (MAX_RADIUS - MIN_RADIUS)) * (STAMP_SIZES - 1))
    for (let x = dot.x - EDGE; x < width + EDGE; x += size) {
      for (let y = dot.y - EDGE; y < height + EDGE; y += size) {
        const left = Math.floor(x * dpr)
        const top = Math.floor(y * dpr)
        const shiftX = Math.floor((x * dpr - left) * STAMP_SHIFTS)
        const shiftY = Math.floor((y * dpr - top) * STAMP_SHIFTS)
        const row = shiftY * STAMP_SHIFTS + shiftX
        context.drawImage(sheet, column * cell, row * cell, cell, cell, left - cell / 2, top - cell / 2, cell, cell)
      }
    }
  }
}

export function Particles({ theme, reducedMotion }: { theme: Theme; reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Disimpan di luar effect supaya ganti tema tidak mengacak ulang titik.
  const fieldRef = useRef<Field | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const field = (fieldRef.current ??= createField())

    const { opacity } = COLORS[theme]
    let stamps: Stamps | null = null
    const draw = () => {
      if (stamps) drawDots(context, field, stamps, opacity)
    }

    // Posisi titik dalam px layar, jadi perubahan ukuran tidak menggesernya.
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, MAX_DPR)
      if (stamps?.dpr !== dpr) stamps = createStamps(theme, dpr)
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      draw()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    let frame = 0
    let last = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < FRAME_MS) return
      moveDots(field, (now - last) / 1000)
      draw()
      last = now
    }
    const syncLoop = () => {
      cancelAnimationFrame(frame)
      if (reducedMotion || document.hidden) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    syncLoop()
    document.addEventListener('visibilitychange', syncLoop)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', syncLoop)
    }
  }, [theme, reducedMotion])

  // h-lvh: tinggi kanvas tidak ikut berubah saat address bar di HP muncul atau hilang.
  return (
    <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-lvh w-full" />
  )
}
