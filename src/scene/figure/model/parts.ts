import { MathUtils, Vector3 } from 'three'
import { ringPoint, type Point, type Sculptor, type Surface, type Weigh } from './sculpt'
import { smooth } from './weights'

const { lerp } = MathUtils
export const TURN = Math.PI * 2
const FRONT = new Vector3(0, 0, 1)
const SIDEWAYS = new Vector3(1, 0, 0)
const UPWARD = new Vector3(0, 1, 0)

/** Satu kerutan kain: alur sempit dengan gundukan lembut di atasnya, memudar ke sisi seberangnya. */
export interface Crease {
  y: number
  /** Sudut tempat kerutannya paling dalam. */
  around: number
  /** Kemiringannya di sepanjang lingkar. */
  tilt: number
  wide: number
  deep: number
}

export function creased(creases: readonly Crease[], angle: number, y: number) {
  let lift = 0
  for (const { y: center, around, tilt, wide, deep } of creases) {
    const off = angle - around
    const away = (y - center - tilt * Math.sin(off)) / wide
    if (Math.abs(away) > 4) continue
    lift += deep * smooth(-0.5, 0.7, Math.cos(off)) * (0.8 * Math.exp(-((away - 1.45) ** 2)) - Math.exp(-(away ** 2)))
  }
  return lift
}

/** Tambalan yang terangkat dari kain, dengan tepi membulat. */
export const patch =
  (place: (across: number, down: number, lift: number, target: Vector3) => void, lift: number): Surface =>
  (u, v, target) => {
    const across = u * 2 - 1
    const down = v * 2 - 1
    const edge = Math.sqrt(Math.max(1 - across ** 14, 0)) * Math.sqrt(Math.max(1 - down ** 18, 0))
    place(across, down, lift * edge - 0.002, target)
  }

/** Titik di permukaan badan, lengan, atau kaki: melingkar, setinggi y, dan terangkat sejauh lift. */
export type Limb = (angle: number, y: number, lift: number, target: Vector3) => void

interface CuffOptions {
  swatch: number
  weigh: Weigh
  /** Tinggi dan tebal cincinnya. */
  tall: number
  thick: number
  columns?: number
}

/** Cincin yang mengelilingi badan, lengan, atau kaki. */
export function cuff(sculptor: Sculptor, limb: Limb, y: number, { swatch, weigh, tall, thick, columns = 28 }: CuffOptions) {
  sculptor.grid(
    (u, v, target) => limb(u * TURN, y + tall * (0.5 - v), thick * Math.sqrt(Math.max(1 - Math.abs(v * 2 - 1) ** 5, 0)) - 0.003, target),
    { columns, rows: 7, swatch, weigh, closed: true },
  )
}

interface BellowsOptions {
  swatch: number
  weigh: Weigh
  folds: number
  deep: number
  columns?: number
}

/** Sendi berlipat: cincin-cincin lunak yang merapat di sisi dalam tekukan. */
export function bellows(sculptor: Sculptor, limb: Limb, from: number, to: number, { swatch, weigh, folds, deep, columns = 28 }: BellowsOptions) {
  sculptor.grid(
    (u, v, target) => {
      const edge = Math.sqrt(1 - Math.abs(v * 2 - 1) ** 10)
      limb(u * TURN, lerp(from, to, v), deep * (0.4 + 0.6 * Math.cos(v * TURN * folds)) * edge - 0.002, target)
    },
    { columns, rows: folds * 5, swatch, weigh, closed: true, open: (_point, _u, v) => 0.68 + 0.32 * Math.cos(v * TURN * folds) },
  )
}

interface BlockOptions {
  at: Point
  /** Setengah lebar, tinggi, dan tebal. */
  half: Point
  swatch: number
  weigh: Weigh
  /** Putaran terhadap sumbu tegak; 0 menghadap ke depan. */
  turn?: number
  /** Putaran di bidang depannya. */
  roll?: number
  /** Mendongak (negatif) atau menunduk. */
  tilt?: number
  /** Kekotakan muka depannya; 2 berarti bundar. */
  square?: number
  /** Seberapa bulat tepinya: 0 tajam, 1 membulat penuh menurut sisi tertipisnya. */
  soft?: number
  columns?: number
}

/** Dari tengah muka depan lewat tepinya ke tengah muka belakang: [bagian datar atau lengkung, sudut lengkungnya]. */
const RINGS = [
  [0, 1],
  [1, 1],
  [1, 0.6],
  [1, 0.25],
  [1, 0],
  [1, 0],
  [1, 0.45],
  [1, 1],
  [0, 1],
] as const
const FRONT_RINGS = 5

/** Balok bertepi bulat; dipakai untuk semua perlengkapan. */
export function block(
  sculptor: Sculptor,
  { at, half, swatch, weigh, turn = 0, roll = 0, tilt = 0, square = 6, soft = 0.55, columns = 20 }: BlockOptions,
) {
  const [wide, tall, deep] = half
  const round = Math.min(wide, tall, deep) * soft
  sculptor.grid(
    (u, v, target) => {
      const index = Math.round((1 - v) * (RINGS.length - 1))
      const [reach, bend] = RINGS[index]
      const inset = round * (1 - Math.cos((bend * Math.PI) / 2))
      const high = Math.max(tall - inset, 0) * reach
      const ring = ringPoint(u * TURN, Math.max(wide - inset, 0) * reach, high, high, square)
      const z = deep - round * (1 - Math.sin((bend * Math.PI) / 2))
      target.set(ring.x, ring.z, index < FRONT_RINGS ? z : -z)
      if (roll) target.applyAxisAngle(FRONT, roll)
      if (tilt) target.applyAxisAngle(SIDEWAYS, tilt)
      if (turn) target.applyAxisAngle(UPWARD, turn)
      target.x += at[0]
      target.y += at[1]
      target.z += at[2]
    },
    { columns, rows: RINGS.length - 1, swatch, weigh, closed: true },
  )
}
