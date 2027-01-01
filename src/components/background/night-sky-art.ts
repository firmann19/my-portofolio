import type { Theme } from '@/config/theme'

/*
 * Bulan, pendar, dan kabut dihitung per piksel satu kali saat halaman dibuka (dan saat tema berganti).
 * Setelah itu semuanya hanya gambar jadi yang digeser oleh CSS.
 */

type Rgb = [number, number, number]

interface SkyColors {
  /** Permukaan bulan, dari dataran gelap sampai tepi kawah yang paling terang. */
  moon: [Rgb, Rgb, Rgb]
  glow: Rgb
  glowStrength: number
  mist: Rgb
  mistStrength: number
}

const COLORS: Record<Theme, SkyColors> = {
  // Kecerahan tertingginya dibatasi supaya teks redup di depan bulan tetap punya kontras 4,5:1.
  dark: {
    moon: [[17, 17, 23], [55, 43, 39], [97, 74, 60]],
    glow: [112, 80, 60],
    glowStrength: 0.17,
    mist: [50, 55, 69],
    mistStrength: 0.62,
  },
  light: {
    moon: [[222, 212, 204], [232, 224, 217], [241, 236, 231]],
    glow: [222, 200, 182],
    glowStrength: 0.22,
    mist: [255, 255, 255],
    mistStrength: 0.9,
  },
}

const MOON_PIXELS = 640
const GLOW_PIXELS = 512
const MIST_WIDTH = 1024
const MIST_HEIGHT = 256

const clamp = (value: number, min = 0, max = 1) => Math.min(Math.max(value, min), max)
const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Deret acak yang selalu sama, supaya bulan dan susunan langitnya tidak berubah tiap kunjungan. */
export function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

const LATTICE = 256
function createLattice(seed: number) {
  const random = createRandom(seed)
  return Float32Array.from({ length: LATTICE * LATTICE }, random)
}

/** Noise halus antara 0 dan 1. */
function valueNoise(lattice: Float32Array, x: number, y: number) {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  // LATTICE pangkat dua, jadi & membungkus indeksnya, juga untuk angka negatif.
  const left = x0 & (LATTICE - 1)
  const right = (x0 + 1) & (LATTICE - 1)
  const top = (y0 & (LATTICE - 1)) * LATTICE
  const bottom = ((y0 + 1) & (LATTICE - 1)) * LATTICE
  const upper = lattice[top + left] + (lattice[top + right] - lattice[top + left]) * u
  const lower = lattice[bottom + left] + (lattice[bottom + right] - lattice[bottom + left]) * u
  return upper + (lower - upper) * v
}

function cloudNoise(lattice: Float32Array, x: number, y: number, octaves: number) {
  let sum = 0
  let weight = 0.5
  let total = 0
  let scale = 1
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(lattice, x * scale, y * scale + i * 17.3) * weight
    total += weight
    weight *= 0.5
    scale *= 2
  }
  return sum / total
}

function paintPixels(canvas: HTMLCanvasElement, width: number, height: number, paint: (data: Uint8ClampedArray) => void) {
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return
  const image = context.createImageData(width, height)
  paint(image.data)
  context.putImageData(image, 0, 0)
}

/** Terang permukaan bulan (0..1). Sama untuk kedua tema, jadi cukup dihitung sekali. */
let moonSurface: Float32Array | null = null

function createMoonSurface() {
  const size = MOON_PIXELS
  const height = new Float32Array(size * size)
  const plains = createLattice(4211)
  const grain = createLattice(977)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      height[y * size + x] = cloudNoise(grain, (x / size) * 26, (y / size) * 26, 4) * 2.6
    }
  }

  // Banyak kawah kecil dan sedikit yang besar, tersebar acak.
  const random = createRandom(60317)
  for (let i = 0; i < 420; i++) {
    const radius = size * (0.0035 + 0.042 * random() ** 8)
    const angle = random() * Math.PI * 2
    const reach = Math.sqrt(random()) * size * 0.49
    const centerX = size / 2 + Math.cos(angle) * reach
    const centerY = size / 2 + Math.sin(angle) * reach
    // Kawah di dekat tepi tampak gepeng karena permukaannya melengkung.
    const squash = Math.max(Math.sqrt(1 - Math.min(reach / (size * 0.5), 0.98) ** 2), 0.25)
    const depth = radius * (0.03 + random() * 0.08)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const range = Math.ceil(radius * 1.8)
    for (let y = Math.max(Math.floor(centerY - range), 0); y < Math.min(centerY + range, size); y++) {
      for (let x = Math.max(Math.floor(centerX - range), 0); x < Math.min(centerX + range, size); x++) {
        const dx = x - centerX
        const dy = y - centerY
        const across = (dx * cos + dy * sin) / squash
        const along = dy * cos - dx * sin
        const distance = Math.hypot(across, along) / radius
        if (distance > 1.8) continue
        const bowl = distance < 1 ? distance * distance - 1 : 0
        const rim = Math.exp(-(((distance - 1) / 0.22) ** 2)) * 0.45
        height[y * size + x] += (bowl + rim) * depth
      }
    }
  }

  const surface = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / (size / 2) - 1
      const ny = (y + 0.5) / (size / 2) - 1
      const radius = nx * nx + ny * ny
      if (radius > 1) continue
      const i = y * size + x
      const slopeX = height[y * size + Math.min(x + 1, size - 1)] - height[y * size + Math.max(x - 1, 0)]
      const slopeY = height[Math.min(y + 1, size - 1) * size + x] - height[Math.max(y - 1, 0) * size + x]
      const nz = Math.sqrt(1 - radius)
      // Dataran gelap yang luas dengan tepi tak beraturan, seperti bulan sungguhan.
      const warp = cloudNoise(grain, nx * 3 + 9, ny * 3 + 4, 3) - 0.5
      const plain = smoothstep(0.38, 0.68, cloudNoise(plains, nx * 1.7 + 5.2 + warp, ny * 1.7 + 8.1 + warp, 4))
      const relief = (slopeX * 0.6 + slopeY * 0.8) * 0.15
      surface[i] = clamp((0.86 - plain * 0.4 + relief) * (0.3 + moonLight(nx, ny) * 0.7) * (0.7 + 0.3 * nz))
    }
  }
  return surface
}

/** Cahaya dari kiri atas (0..1), dihitung dari letak di piringan bulan antara -1 dan 1. */
function moonLight(nx: number, ny: number) {
  const nz = Math.sqrt(Math.max(1 - nx * nx - ny * ny, 0))
  return smoothstep(-0.7, 0.75, nz * 0.45 - nx * 0.42 - ny * 0.5)
}

export function paintMoon(canvas: HTMLCanvasElement, theme: Theme) {
  const surface = (moonSurface ??= createMoonSurface())
  const [low, middle, high] = COLORS[theme].moon
  const size = MOON_PIXELS
  paintPixels(canvas, size, size, (data) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const edge = size / 2 - Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2)
        if (edge <= 0) continue
        const i = y * size + x
        const tone = surface[i]
        const [from, to, mix] = tone < 0.45 ? [low, middle, tone / 0.45] : [middle, high, (tone - 0.45) / 0.55]
        for (let c = 0; c < 3; c++) data[i * 4 + c] = from[c] + (to[c] - from[c]) * mix
        // Sisi gelapnya melebur ke langit, jadi yang terbaca hanya lengkung yang terkena cahaya.
        const light = moonLight((x + 0.5) / (size / 2) - 1, (y + 0.5) / (size / 2) - 1)
        data[i * 4 + 3] = clamp(edge / 1.6) * (0.08 + 0.92 * light) * 255
      }
    }
  })
}

export function paintGlow(canvas: HTMLCanvasElement, theme: Theme) {
  const { glow, glowStrength } = COLORS[theme]
  const random = createRandom(31)
  const size = GLOW_PIXELS
  paintPixels(canvas, size, size, (data) => {
    for (let i = 0; i < size * size; i++) {
      const distance = Math.hypot((i % size) / (size / 2) - 1, Math.floor(i / size) / (size / 2) - 1)
      const strength = Math.max(1 - distance, 0) ** 2.2 * glowStrength
      data[i * 4] = glow[0]
      data[i * 4 + 1] = glow[1]
      data[i * 4 + 2] = glow[2]
      // Sedikit acak memecah garis-garis gradasi yang terlihat di warna segelap ini.
      data[i * 4 + 3] = strength > 0 ? strength * 255 + random() - 0.5 : 0
    }
  })
}

/** Satu lembar kabut. Semua tepinya sudah memudar di gambarnya, jadi bisa digeser tanpa mask yang mahal. */
export function paintMist(canvas: HTMLCanvasElement, theme: Theme, seed: number) {
  const { mist, mistStrength } = COLORS[theme]
  const lattice = createLattice(seed)
  paintPixels(canvas, MIST_WIDTH, MIST_HEIGHT, (data) => {
    for (let y = 0; y < MIST_HEIGHT; y++) {
      const v = y / MIST_HEIGHT
      for (let x = 0; x < MIST_WIDTH; x++) {
        const u = x / MIST_WIDTH
        const fade = Math.sin(v * Math.PI) ** 1.5 * smoothstep(0, 0.42, u) * smoothstep(1, 0.86, u)
        const bend = cloudNoise(lattice, u * 4, v * 2 + 40, 3) - 0.5
        // Ditarik ke samping: serat panjang, bukan gumpalan.
        const wisp = cloudNoise(lattice, u * 4, v * 6 + bend * 2.6, 6)
        const i = (y * MIST_WIDTH + x) * 4
        data[i] = mist[0]
        data[i + 1] = mist[1]
        data[i + 2] = mist[2]
        data[i + 3] = smoothstep(0.36, 0.86, wisp) * fade * mistStrength * 255
      }
    }
  })
}
