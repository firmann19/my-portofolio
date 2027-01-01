import { MathUtils } from 'three'

const { lerp, smoothstep } = MathUtils

/** capsules: dua mata tenang yang mendatar. code: </>. check: tanda centang untuk pesan yang sudah terkirim. */
export type EyeShape = 'capsules' | 'code' | 'check'

type Stroke = readonly [x0: number, y0: number, x1: number, y1: number]

interface Shape {
  strokes: readonly Stroke[]
  /** Setengah tebal goresannya. */
  radius: number
  /** Goresan tengah hanya terlihat di </>. */
  middle: number
}

/*
 * Setiap bentuk memakai lima goresan yang sama: dua untuk mata kiri layar, dua untuk mata kanan, satu di tengah.
 * Karena itu bentuknya bisa saling berubah tanpa potongan. Satuannya sama dengan badan Arka, di bidang tepat di balik kaca helm.
 */
const SHAPES: Record<EyeShape, Shape> = {
  capsules: {
    strokes: [
      [-0.084, 0, -0.069, 0],
      [-0.084, 0, -0.069, 0],
      [0.084, 0, 0.069, 0],
      [0.084, 0, 0.069, 0],
      [0, 0, 0, 0],
    ],
    radius: 0.0245,
    middle: 0,
  },
  code: {
    strokes: [
      [-0.104, 0, -0.056, 0.038],
      [-0.104, 0, -0.056, -0.038],
      [0.104, 0, 0.056, 0.038],
      [0.104, 0, 0.056, -0.038],
      [0.016, 0.046, -0.016, -0.046],
    ],
    radius: 0.0082,
    middle: 1,
  },
  check: {
    strokes: [
      [-0.066, 0, -0.02, -0.042],
      [-0.066, 0, -0.02, -0.042],
      [0.07, 0.044, -0.02, -0.042],
      [0.07, 0.044, -0.02, -0.042],
      [-0.02, -0.042, -0.02, -0.042],
    ],
    radius: 0.0102,
    middle: 0,
  },
}
const CHANGE_TIME = 0.42

export const STROKES = SHAPES.capsules.strokes.length

/** Bentuk mata yang sedang tampil. Pergantiannya lewat satu kedipan pelan. */
export class EyeStrokes {
  /** Empat angka per goresan. */
  readonly values = new Float32Array(SHAPES.capsules.strokes.flat())
  radius = SHAPES.capsules.radius
  middle = 0
  /** 1: terbuka. Turun lalu naik lagi selama bentuknya berganti. */
  open = 1

  private shape: EyeShape = 'capsules'
  private progress = 1
  private readonly from = new Float32Array(this.values)
  private fromRadius = this.radius
  private fromMiddle = this.middle

  step(shape: EyeShape, delta: number, instantly: boolean) {
    if (shape !== this.shape) {
      this.shape = shape
      this.from.set(this.values)
      this.fromRadius = this.radius
      this.fromMiddle = this.middle
      this.progress = 0
    }
    if (this.progress >= 1) return
    this.progress = instantly ? 1 : Math.min(this.progress + delta / CHANGE_TIME, 1)
    const share = smoothstep(this.progress, 0.2, 0.8)
    const goal = SHAPES[shape]
    goal.strokes.forEach((stroke, index) =>
      stroke.forEach((end, axis) => {
        const at = index * 4 + axis
        this.values[at] = lerp(this.from[at], end, share)
      }),
    )
    this.radius = lerp(this.fromRadius, goal.radius, share)
    this.middle = lerp(this.fromMiddle, goal.middle, share)
    this.open = 1 - 0.8 * Math.sin(this.progress * Math.PI)
  }
}
