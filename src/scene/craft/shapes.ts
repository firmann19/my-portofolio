/**
 * Bentuk karya di tiap tahap, dari pesan sampai halaman jadi. Semuanya kotak dan garis tanpa tulisan.
 * Satuannya: tinggi karya kira-kira 1, dengan titik nol di tengah lempengnya.
 */

/** panel dan deep: bidang di atas kaca yang sedikit lebih terang dan lebih gelap. */
export type Tone = 'ink' | 'muted' | 'accent' | 'blue' | 'green' | 'panel' | 'deep'

export interface Mark {
  x: number
  y: number
  w: number
  h: number
  tone: Tone
  /** Radius sudut; kalau kosong ujungnya bulat penuh. */
  r?: number
  turn?: number
  alpha?: number
  /** 0 biasa, 1 menyala. */
  glow?: number
  /** Tebal garis tepi. Kosong berarti bidangnya terisi. */
  line?: number
  /** Kelompok isian formulir yang menyalakannya, atau 'all' kalau menunggu semuanya. */
  needs?: number | 'all'
}

export type StageName = 'message' | 'gather' | 'held' | 'brief' | 'wire' | 'layers' | 'window'

interface Stage {
  width: number
  height: number
  scale: number
  /** Rebah, menoleh, dan berputar di bidangnya, dalam radian. */
  tilt: number
  yaw: number
  roll: number
  /** Jarak antar lempeng. 0: menyatu. */
  gap: number
  /** Seberapa kuat warna lapisan di lempengnya. */
  tint: number
  /** Cahaya lembut di belakang karya. */
  halo: number
  /** Cahaya yang berlari di tepi. */
  run: number
  /** Isi lempeng belakang, tengah, dan depan. null: tidak dipakai di tahap ini. */
  marks: readonly [back: readonly (Mark | null)[], middle: readonly (Mark | null)[], front: readonly (Mark | null)[]]
}

/** Banyak tanda di lempeng belakang, tengah, dan depan. */
export const MARK_COUNTS = [7, 8, 26] as const

const bar = (x: number, y: number, w: number, h: number, tone: Tone, more: Partial<Mark> = {}): Mark => ({ x, y, w, h, tone, ...more })
/** Garis dari satu titik ke titik lain. */
const stroke = (x1: number, y1: number, x2: number, y2: number, h: number, tone: Tone, more: Partial<Mark> = {}): Mark => ({
  x: (x1 + x2) / 2,
  y: (y1 + y2) / 2,
  w: Math.hypot(x2 - x1, y2 - y1) + h,
  h,
  turn: Math.atan2(y2 - y1, x2 - x1),
  tone,
  ...more,
})

const LEFT = -0.31
/** Baris isian yang rata kiri. */
const field = (y: number, w: number, h: number, needs: number): Mark => bar(LEFT + w / 2, y, w, h, 'muted', { alpha: 0.5, needs })

const MESSAGE = [
  field(0.4, 0.17, 0.026, 0),
  field(0.325, 0.62, 0.052, 0),
  field(0.215, 0.23, 0.026, 1),
  field(0.14, 0.62, 0.052, 1),
  field(0.03, 0.2, 0.026, 2),
  field(-0.045, 0.62, 0.052, 2),
  field(-0.13, 0.55, 0.052, 2),
  field(-0.215, 0.36, 0.052, 2),
  bar(0.2, -0.385, 0.22, 0.085, 'muted', { line: 0.012, alpha: 0.75, needs: 'all' }),
] as const

const ENVELOPE = [
  null,
  stroke(-0.42, 0.25, 0, -0.045, 0.018, 'ink', { alpha: 0.85 }),
  null,
  stroke(0, -0.045, 0.42, 0.25, 0.018, 'ink', { alpha: 0.85 }),
  null,
  stroke(-0.41, -0.245, -0.15, 0.0, 0.014, 'muted', { alpha: 0.7 }),
  stroke(0.15, 0.0, 0.41, -0.245, 0.014, 'muted', { alpha: 0.7 }),
  null,
  bar(0, -0.045, 0.15, 0.15, 'accent', { glow: 0.8 }),
] as const

const BRIEF = [
  bar(-0.11, 0.405, 0.42, 0.058, 'ink'),
  bar(0.085, 0.2, 0.43, 0.036, 'ink', { alpha: 0.85 }),
  bar(-0.265, 0.175, 0.095, 0.095, 'accent', { line: 0.016 }),
  bar(0.035, 0.145, 0.33, 0.026, 'muted', { alpha: 0.7 }),
  bar(-0.265, -0.035, 0.095, 0.095, 'accent', { line: 0.016 }),
  bar(0.06, -0.01, 0.38, 0.036, 'ink', { alpha: 0.85 }),
  bar(0.085, -0.065, 0.43, 0.026, 'muted', { alpha: 0.7 }),
  bar(0.095, -0.22, 0.45, 0.036, 'ink', { alpha: 0.85 }),
  bar(-0.265, -0.245, 0.095, 0.095, 'accent', { line: 0.016 }),
  bar(-0.18, 0.325, 0.28, 0.026, 'muted', { alpha: 0.7 }),
  bar(0.0, -0.275, 0.26, 0.026, 'muted', { alpha: 0.7 }),
  // Titik di dalam tiap lingkaran: pokok yang sudah dibahas.
  bar(-0.265, 0.175, 0.04, 0.04, 'accent', { glow: 0.8 }),
  bar(-0.265, -0.035, 0.04, 0.04, 'accent', { glow: 0.8 }),
  bar(-0.265, -0.245, 0.04, 0.04, 'accent', { glow: 0.8 }),
  bar(0, -0.415, 0.64, 0.01, 'muted', { alpha: 0.5 }),
  bar(-0.16, -0.415, 0.32, 0.014, 'accent', { glow: 0.5 }),
] as const

const THIN = 0.01
const IMAGE = { x: 0.33, y: 0.09, w: 0.54, h: 0.38 }
const CARDS = [-0.43, 0, 0.43]
const corner = (side: 1 | -1) =>
  stroke(IMAGE.x - IMAGE.w / 2 + 0.015, IMAGE.y - (side * IMAGE.h) / 2 + side * 0.015, IMAGE.x + IMAGE.w / 2 - 0.015, IMAGE.y + (side * IMAGE.h) / 2 - side * 0.015, 0.006, 'muted', { alpha: 0.6 })

const WIREFRAME = [
  bar(-0.55, 0.42, 0.14, 0.045, 'muted', { line: THIN, r: 0.012 }),
  bar(-0.34, 0.225, 0.52, 0.066, 'ink', { line: THIN, r: 0.014 }),
  bar(0.33, 0.42, 0.09, 0.022, 'muted'),
  bar(-0.41, 0.13, 0.38, 0.066, 'ink', { line: THIN, r: 0.014 }),
  bar(0.45, 0.42, 0.09, 0.022, 'muted'),
  bar(-0.37, 0.05, 0.46, 0.018, 'muted', { alpha: 0.8 }),
  bar(-0.42, 0.01, 0.36, 0.018, 'muted', { alpha: 0.8 }),
  bar(-0.5, -0.07, 0.2, 0.066, 'accent', { line: THIN, r: 0.02 }),
  bar(0.57, 0.42, 0.09, 0.022, 'muted'),
  bar(0, 0.365, 1.3, 0.006, 'muted', { alpha: 0.8 }),
  { ...IMAGE, tone: 'ink', line: THIN, r: 0.02 },
  corner(1),
  corner(-1),
  ...CARDS.map((x) => bar(x, -0.32, 0.38, 0.2, 'ink', { line: THIN, r: 0.02, alpha: 0.85 })),
  // Garis bantu: tembaga, dan melewati tepi halamannya.
  bar(0.03, 0, 0.006, 1.06, 'accent', { alpha: 0.9, r: 0 }),
  bar(0, -0.165, 1.46, 0.006, 'accent', { alpha: 0.9, r: 0 }),
  bar(0.03, -0.165, 0.05, 0.05, 'accent', { line: THIN }),
] as const satisfies readonly Mark[]

const PAGE: readonly Mark[] = [
  bar(0.06, 0.42, 0.62, 0.058, 'panel'),
  bar(-0.34, 0.225, 0.52, 0.066, 'ink'),
  bar(-0.61, 0.42, 0.036, 0.036, 'accent'),
  bar(-0.41, 0.13, 0.38, 0.066, 'ink'),
  bar(-0.55, 0.42, 0.036, 0.036, 'muted'),
  bar(-0.37, 0.05, 0.46, 0.022, 'muted'),
  bar(-0.42, 0.005, 0.36, 0.022, 'muted'),
  bar(-0.5, -0.08, 0.2, 0.074, 'accent', { glow: 0.7, r: 0.022 }),
  bar(-0.49, 0.42, 0.036, 0.036, 'muted'),
  bar(0, 0.36, 1.34, 0.006, 'muted', { alpha: 0.6 }),
  { ...IMAGE, tone: 'accent', glow: 0.35, r: 0.03, alpha: 0.95 },
  // Pemandangan sederhana di dalam gambarnya: matahari di atas cakrawala.
  bar(0.45, 0.17, 0.1, 0.1, 'ink', { glow: 0.4 }),
  bar(0.33, 0.0, 0.46, 0.03, 'deep', { alpha: 0.55 }),
  ...CARDS.map((x) => bar(x, -0.32, 0.38, 0.2, 'panel', { r: 0.026 })),
  bar(-0.52, -0.27, 0.12, 0.028, 'accent', { glow: 0.4 }),
  bar(-0.09, -0.27, 0.12, 0.028, 'blue', { glow: 0.4 }),
  bar(0.34, -0.27, 0.12, 0.028, 'green', { glow: 0.4 }),
  bar(0.27, -0.045, 0.34, 0.02, 'deep', { alpha: 0.35 }),
  ...CARDS.flatMap((x) => [bar(x - 0.02, -0.335, 0.28, 0.02, 'muted', { alpha: 0.75 }), bar(x - 0.06, -0.375, 0.2, 0.02, 'muted', { alpha: 0.5 })]),
]

const NONE: readonly (Mark | null)[] = []

/** Lempeng tengah: layanan yang saling terhubung. Isinya di bagian depan, karena yang belakang tertutup lapisan di atasnya. */
const SERVICES = [
  stroke(-0.3, -0.27, -0.12, -0.27, 0.012, 'blue', { glow: 0.5 }),
  stroke(0.12, -0.27, 0.3, -0.27, 0.012, 'blue', { glow: 0.5 }),
  ...CARDS.map((x) => bar(x, -0.27, 0.27, 0.2, 'blue', { line: 0.014, r: 0.03 })),
  ...CARDS.map((x) => bar(x, -0.27, 0.11, 0.045, 'blue', { glow: 0.6 })),
] as const
/** Lempeng belakang: baris-baris data. */
const ROWS = [
  bar(0, -0.115, 1.2, 0.05, 'green', { r: 0.012, alpha: 0.8 }),
  ...[-0.2, -0.28, -0.36].map((y) => bar(0, y, 1.2, 0.036, 'green', { r: 0.01, alpha: 0.38 })),
  bar(-0.27, -0.234, 0.012, 0.285, 'deep', { r: 0, alpha: 0.55 }),
  bar(0.12, -0.234, 0.012, 0.285, 'deep', { r: 0, alpha: 0.55 }),
  bar(0.36, -0.28, 0.32, 0.036, 'green', { glow: 0.8, r: 0.01 }),
] as const

const FLAT = { gap: 0, tint: 0, run: 0 }

export const STAGES: Record<StageName, Stage> = {
  message: { ...FLAT, width: 0.86, height: 1.04, scale: 1, tilt: 0.03, yaw: -0.24, roll: 0.03, halo: 0.12, marks: [NONE, NONE, MESSAGE] },
  gather: { ...FLAT, width: 0.94, height: 0.62, scale: 1.12, tilt: 0.05, yaw: -0.3, roll: 0, halo: 0.35, run: 1, marks: [NONE, NONE, ENVELOPE] },
  held: { ...FLAT, width: 0.94, height: 0.62, scale: 1, tilt: -0.16, yaw: -0.2, roll: 0, halo: 0.8, marks: [NONE, NONE, ENVELOPE] },
  brief: { ...FLAT, width: 0.86, height: 1.04, scale: 1, tilt: 0.02, yaw: -0.26, roll: -0.02, halo: 0.12, marks: [NONE, NONE, BRIEF] },
  wire: { ...FLAT, width: 1.36, height: 0.96, scale: 0.96, tilt: 0.02, yaw: -0.3, roll: 0, halo: 0.14, marks: [NONE, NONE, WIREFRAME] },
  layers: { width: 1.36, height: 0.96, scale: 0.72, tilt: -0.86, yaw: 0, roll: 0.36, gap: 0.46, tint: 1, halo: 0.2, run: 0, marks: [ROWS, SERVICES, PAGE] },
  window: { ...FLAT, width: 1.36, height: 0.96, scale: 1, tilt: 0.02, yaw: -0.22, roll: 0, halo: 0.75, marks: [NONE, NONE, PAGE] },
}

/** Tahap untuk tiap langkah kerja; langkah 0 adalah formulirnya. */
export const STEP_STAGES: readonly StageName[] = ['message', 'brief', 'wire', 'layers', 'window']
