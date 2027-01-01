import { MathUtils, type Vector3 } from 'three'
import { SWATCH } from './material'
import { bellows, block, creased, cuff, patch, TURN, type Crease, type Limb } from './parts'
import { profile, ringPoint, type Sculptor, type Weigh } from './sculpt'
import { boneName, ELBOW_Y, GROUND_Y, HIP_X, KNEE_Y, SHOULDER, type Side } from './skeleton'
import { legWeights, only, SIDES, sleeveWeights, smooth, torsoWeights } from './weights'

const { lerp } = MathUtils

/* Penampang tiap ketinggian: [y, setengah lebar, kedalaman depan, belakang, kekotakan atau geseran z] */
const SHELL_TOP = 1.07
const SHELL_BOTTOM = 0.44
/** Cangkang dada yang keras, dari pinggang ke cincin leher. */
const SHELL = profile([
  [0.44, 0.312, 0.2, 0.19, 2.4],
  [0.5, 0.33, 0.216, 0.196, 2.45],
  [0.62, 0.358, 0.236, 0.204, 2.55],
  [0.76, 0.378, 0.242, 0.208, 2.6],
  [0.86, 0.378, 0.232, 0.206, 2.55],
  [0.93, 0.355, 0.218, 0.2, 2.45],
  [0.98, 0.31, 0.212, 0.2, 2.3],
  [1.02, 0.262, 0.214, 0.206, 2.1],
  [1.07, 0.235, 0.216, 0.212, 2],
])
/** Pinggang lentur di antara cangkang dada dan sabuk. */
const WAIST = profile([
  [0.12, 0.278, 0.18, 0.176, 2.3],
  [0.28, 0.288, 0.19, 0.18, 2.3],
  [0.38, 0.29, 0.188, 0.178, 2.35],
  [0.5, 0.31, 0.2, 0.186, 2.4],
])
/** Panggul: bagian atas celana sebelum terbagi menjadi dua kaki. */
const PELVIS = profile([
  [-0.2, 0.3, 0.182, 0.19],
  [-0.05, 0.306, 0.194, 0.204],
  [0.1, 0.3, 0.198, 0.2],
  [0.24, 0.288, 0.192, 0.184],
])
/** Pelindung keras di atas kain lengan: sudut tengahnya, tingginya, dan tebalnya. */
export const SHOULDER_PAD = { angle: 1.5, y: 0.85, thick: 0.021 }
export const ELBOW_PAD = { angle: 2.5, y: ELBOW_Y + 0.004, thick: 0.024 }
const SLEEVE = profile([
  [-0.02, 0.078, 0.082, 0],
  [0.06, 0.09, 0.094, 0],
  [0.16, 0.103, 0.107, 0],
  [0.27, 0.107, 0.112, 0],
  [0.4, 0.101, 0.11, 0],
  [0.52, 0.113, 0.123, 0],
  [0.66, 0.122, 0.134, 0],
  [0.8, 0.125, 0.138, 0],
  [0.88, 0.12, 0.134, -0.008],
  [0.94, 0.1, 0.116, -0.02],
  [0.98, 0.06, 0.074, -0.036],
  [0.996, 0, 0, -0.044],
])
const LEG = profile([
  [-1.38, 0.106, 0.11, 0.116, -0.004],
  [-1.24, 0.128, 0.132, 0.14, -0.008],
  [-1.08, 0.138, 0.142, 0.154, -0.01],
  [-0.9, 0.134, 0.138, 0.15, -0.006],
  [-0.69, 0.128, 0.142, 0.136, 0.006],
  [-0.5, 0.144, 0.158, 0.156, 0.004],
  [-0.3, 0.157, 0.172, 0.174, 0],
  [-0.12, 0.161, 0.178, 0.184, 0],
  [0.24, 0.155, 0.17, 0.176, 0],
])
/** Sepatu bot, dari tumit ke ujung: [z, setengah lebar, tinggi di atas tanah]. */
const HEEL = -0.16
const TOE = 0.3
/** Ujung sepatu dipotong sedikit; tanpa ini lebarnya habis menjadi bilah tipis yang runcing. */
const BLUNT = 0.016
const BOOT = profile([
  [-0.16, 0, 0.12],
  [-0.15, 0.056, 0.2],
  [-0.11, 0.09, 0.27],
  [0, 0.104, 0.3],
  [0.07, 0.106, 0.252],
  [0.13, 0.108, 0.206],
  [0.19, 0.107, 0.178],
  [0.245, 0.092, 0.156],
  [0.283, 0.06, 0.13],
  [0.3, 0, 0.1],
])
const SOLE_HEIGHT = 0.078

const WAIST_CREASES: Crease[] = [
  { y: 0.2, around: 0.6, tilt: 0.03, wide: 0.026, deep: 0.01 },
]
/* Kerutan berkumpul di atas dan di bawah setiap sendi, tempat kainnya terlipat. */
const SLEEVE_CREASES: Crease[] = [
  { y: 0.86, around: -1.5, tilt: 0.04, wide: 0.026, deep: 0.013 },
  { y: 0.72, around: 0.4, tilt: 0.05, wide: 0.03, deep: 0.014 },
  { y: 0.655, around: 2.3, tilt: -0.05, wide: 0.03, deep: 0.013 },
  { y: 0.6, around: -0.5, tilt: 0.04, wide: 0.026, deep: 0.015 },
  { y: 0.545, around: 1.1, tilt: -0.035, wide: 0.024, deep: 0.012 },
  { y: 0.255, around: 0.1, tilt: 0.04, wide: 0.026, deep: 0.014 },
  { y: 0.19, around: -1.7, tilt: -0.035, wide: 0.026, deep: 0.013 },
  { y: 0.13, around: 1.5, tilt: 0.03, wide: 0.022, deep: 0.013 },
  { y: 0.075, around: -0.4, tilt: 0.02, wide: 0.02, deep: 0.012 },
]
const LEG_CREASES: Crease[] = [
  // Tarikan kain yang menyebar dari pangkal paha.
  { y: -0.1, around: 0.25, tilt: 0.12, wide: 0.032, deep: 0.012 },
  { y: -0.18, around: -0.5, tilt: 0.12, wide: 0.032, deep: 0.014 },
  { y: -0.16, around: 2.9, tilt: -0.05, wide: 0.036, deep: 0.014 },
  { y: -0.26, around: -0.9, tilt: 0.08, wide: 0.034, deep: 0.014 },
  { y: -0.4, around: 0.5, tilt: -0.06, wide: 0.032, deep: 0.013 },
  { y: -0.47, around: -1, tilt: 0.05, wide: 0.03, deep: 0.015 },
  { y: -0.52, around: 1.2, tilt: 0.04, wide: 0.026, deep: 0.013 },
  { y: -0.885, around: 0.5, tilt: 0.05, wide: 0.03, deep: 0.014 },
  { y: -0.95, around: 2.7, tilt: 0.045, wide: 0.032, deep: 0.015 },
  { y: -1.02, around: -0.7, tilt: -0.05, wide: 0.032, deep: 0.014 },
  { y: -1.1, around: 0.8, tilt: 0.045, wide: 0.03, deep: 0.017 },
  { y: -1.165, around: -0.5, tilt: 0.03, wide: 0.028, deep: 0.018 },
  { y: -1.225, around: 1.4, tilt: -0.03, wide: 0.026, deep: 0.016 },
]

/** Permukaan cangkang dada. Perlengkapan di dada dan bahu menempel padanya. */
export const shellPoint: Limb = (angle, y, lift, target) => {
  const [width, front, back, squareness] = SHELL(y)
  const { x, z } = ringPoint(angle, width + lift, front + lift, back + lift, squareness)
  target.set(x, y, z)
}
/** Kedalaman cangkang dada di jarak x dari garis tengah. */
export function shellDepth(x: number, y: number, ahead = true) {
  const [width, front, back, squareness] = SHELL(y)
  return (ahead ? front : -back) * Math.max(1 - (Math.abs(x) / width) ** squareness, 0) ** (1 / squareness)
}
/** Tinggi bahu di jarak x dari garis tengah. */
export function shoulderHeight(x: number) {
  let low = 0.86
  let high = SHELL_TOP
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2
    if (SHELL(middle)[0] > x) low = middle
    else high = middle
  }
  return low
}

const waistPoint: Limb = (angle, y, lift, target) => {
  const [width, front, back, squareness] = WAIST(y)
  const reach = lift + creased(WAIST_CREASES, angle, y)
  const { x, z } = ringPoint(angle, width + reach, front + reach, back + reach, squareness)
  target.set(x, y, z)
}
/** Permukaan panggul di bawah sabuk, untuk sabuk dan kantungnya. */
export const beltPoint: Limb = (angle, y, lift, target) => {
  const [width, front, back] = PELVIS(y)
  const { x, z } = ringPoint(angle, width + lift, front + lift, back + lift, 2.2)
  target.set(x, y, z)
}

export function addTorso(sculptor: Sculptor) {
  const chest = only('chest')
  sculptor.grid(
    (u, v, target) => {
      const y = lerp(SHELL_TOP, SHELL_BOTTOM, 0.55 * v + 0.45 * Math.sin((v * Math.PI) / 2))
      // Tepi bawahnya membulat ke dalam.
      shellPoint(u * TURN, y, -0.03 * smooth(0.965, 1, v), target)
    },
    { columns: 52, rows: 28, swatch: SWATCH.shell, weigh: chest, closed: true, open: ({ y }) => 0.55 + 0.45 * (1 - smooth(0.97, 1.05, y)) },
  )
  cuff(sculptor, shellPoint, 0.468, { swatch: SWATCH.joint, weigh: chest, tall: 0.062, thick: 0.016, columns: 56 })
  bellows(sculptor, waistPoint, 0.48, 0.25, { swatch: SWATCH.joint, weigh: torsoWeights, folds: 4, deep: 0.02, columns: 44 })
  for (const side of SIDES) {
    // Cincin sendi bahu, tempat lengan terkunci ke cangkang.
    const shoulder: Weigh = ({ y }) => [[boneName.shoulder(side), smooth(0.72, 0.98, y)], ['chest', 1 - smooth(0.72, 0.98, y)]]
    sculptor.tube(
      (t, target) => {
        const angle = t * TURN
        const up = Math.cos(angle)
        target.set(side * (0.366 - 0.034 * up), 0.845 + up * 0.14, SHOULDER.z + side * Math.sin(angle) * 0.146)
      },
      { radius: 0.022, segments: 44, sides: 9, swatch: SWATCH.joint, weigh: shoulder, closed: true },
    )
  }
}

/** Permukaan satu lengan baju. */
export const sleevePoint = (side: Side): Limb => (angle, y, lift, target) => {
  const [width, depth, shift] = SLEEVE(y)
  const reach = lift + creased(SLEEVE_CREASES, angle * side, y)
  const ring = ringPoint(angle, width + reach, depth + reach, depth + reach, 2.1)
  target.set(SHOULDER.x * side + ring.x + side * shift, y, SHOULDER.z + ring.z)
}

export function addSleeve(sculptor: Sculptor, side: Side) {
  const x = SHOULDER.x * side
  const weigh = sleeveWeights(side)
  const sleeve = sleevePoint(side)
  // Ketiak dan sisi dalam lengan menghadap badan.
  const inner = (point: Vector3) => 1 - 0.4 * smooth(0.01, 0.1, (x - point.x) * side) * smooth(0.2, 0.7, point.y)
  sculptor.grid(
    (u, v, target) => sleeve(u * TURN, v < 0.14 ? lerp(0.996, 0.9, (v / 0.14) ** 1.6) : lerp(0.9, -0.02, (v - 0.14) / 0.86), 0, target),
    { columns: 30, rows: 80, swatch: SWATCH.suit, weigh, closed: true, open: inner },
  )
  bellows(sculptor, sleeve, ELBOW_Y + 0.11, ELBOW_Y - 0.1, { swatch: SWATCH.joint, weigh, folds: 5, deep: 0.014 })
  // Pelindung bahu yang keras dan pelindung siku di sisi luar.
  sculptor.grid(
    patch((across, down, lift, target) => sleeve(side * (SHOULDER_PAD.angle + side * across * 1.2 * Math.sqrt(1 - 0.7 * down ** 4)), SHOULDER_PAD.y - down * 0.085, lift, target), SHOULDER_PAD.thick),
    { columns: 22, rows: 14, swatch: SWATCH.shell, weigh },
  )
  cuff(sculptor, sleeve, 0.738, { swatch: SWATCH.joint, weigh, tall: 0.05, thick: 0.016 })
  sculptor.grid(
    patch((across, down, lift, target) => sleeve(side * (ELBOW_PAD.angle + side * across * 0.7 * Math.sqrt(1 - 0.6 * down ** 4)), ELBOW_PAD.y - down * 0.075, lift, target), ELBOW_PAD.thick),
    { columns: 16, rows: 14, swatch: SWATCH.panel, weigh },
  )
  // Cincin pengunci sarung tangan.
  cuff(sculptor, sleeve, 0.012, { swatch: SWATCH.metal, weigh, tall: 0.056, thick: 0.018 })
  cuff(sculptor, sleeve, -0.012, { swatch: SWATCH.joint, weigh, tall: 0.026, thick: 0.023 })
  sculptor.tube((t, target) => sleeve(t * TURN, 0.018, 0.0165, target), { radius: 0.0044, segments: 36, sides: 5, swatch: SWATCH.accent, weigh, closed: true })
}

/** Bagian dalam celana yang tersembunyi di balik belahan sebelahnya. */
const TUCK = 0.45

/**
 * Celana dibuat sebagai dua belahan utuh dari sabuk sampai sepatu. Di panggul tiap belahan mengikuti setengah badan,
 * lalu perlahan membulat menjadi paha, jadi tidak ada garis potong di antara panggul dan kaki.
 */
export const trouserPoint = (side: Side): Limb => (angle, y, lift, target) => {
  const theta = Math.atan2(Math.sin(angle * side), Math.cos(angle * side))
  const share = 1 - smooth(-0.16, 0.08, y)
  // Di dekat garis tengah kerutannya memudar, supaya kedua belahan bertemu dengan rata.
  const reach = lift + creased(LEG_CREASES, theta, y) * lerp(smooth(0.35, 1, theta) * (1 - smooth(2.2, 2.8, theta)), 1, share)
  const [width, front, back, shift] = LEG(y)
  const thigh = ringPoint(theta, width + reach, front + reach, back + reach, 2.05)
  let x = HIP_X + thigh.x
  let z = thigh.z + shift
  if (share < 1) {
    const [hipWidth, hipFront, hipBack] = PELVIS(y)
    const at = (turn: number) => ringPoint(turn, hipWidth + reach, hipFront + reach, hipBack + reach, 2.2)
    let hip = at(theta)
    if (theta < -TUCK && theta > TUCK - Math.PI) {
      const from = at(-TUCK)
      const to = at(TUCK - Math.PI)
      const along = (-theta - TUCK) / (Math.PI - 2 * TUCK)
      hip = { x: lerp(from.x, to.x, along), z: lerp(from.z, to.z, along) }
    }
    x = lerp(hip.x, x, share)
    // Sisi dalamnya sedikit menyelam, supaya kedua belahan bertemu tepat di garis tengah.
    z = lerp(hip.z, z, share) * (1 - 0.16 * (1 - share) * smooth(0, 0.4, Math.min(-theta, Math.PI + theta)))
  }
  target.set(side * x, y, z)
}

export function addLegs(sculptor: Sculptor) {
  for (const side of SIDES) {
    const x = HIP_X * side
    const weigh = legWeights(side)
    const leg = trouserPoint(side)
    const inside = (point: Vector3) => 1 - 0.5 * smooth(0.03, 0.13, (x - point.x) * side) * smooth(-1.3, -0.4, point.y) * (1 - smooth(-0.1, 0.05, point.y))
    sculptor.grid((u, v, target) => leg(u * TURN, lerp(0.22, -1.38, v), 0, target), {
      columns: 40,
      rows: 98,
      swatch: SWATCH.suit,
      weigh,
      closed: true,
      open: inside,
    })
    // Panel pinggul dari sabuk ke sisi luar paha.
    sculptor.grid(
      patch((across, down, lift, target) => {
        const share = (down + 1) / 2
        leg(side * (1.55 + side * across * lerp(0.66, 0.5, share)), lerp(0.2, -0.235, share), lift, target)
      }, 0.012),
      { columns: 14, rows: 22, swatch: SWATCH.panel, weigh },
    )
    bellows(sculptor, leg, KNEE_Y + 0.12, KNEE_Y - 0.12, { swatch: SWATCH.joint, weigh, folds: 5, deep: 0.017, columns: 36 })
    // Pelindung lutut: bantalan lebar yang menyatu dengan celana, dengan pelat keras di tengahnya.
    const knee = (wide: number, tall: number, lift: number, swatch: number) =>
      sculptor.grid(
        patch((across, down, up, target) => leg(across * wide * Math.sqrt(1 - 0.55 * down ** 4), KNEE_Y + 0.004 - down * tall, up, target), lift),
        { columns: 16, rows: 14, swatch, weigh },
      )
    knee(1.02, 0.125, 0.026, SWATCH.panel)
    knee(0.72, 0.09, 0.037, SWATCH.shell)
    addBoot(sculptor, side, leg, weigh)
  }
}

/** Sepatu bot besar: batang berlapis, badan yang membulat, dan sol tebal bergerigi. */
function addBoot(sculptor: Sculptor, side: Side, leg: Limb, legWeigh: Weigh) {
  const x = HIP_X * side
  const weigh = only(boneName.foot(side))
  const ankle: Weigh = (point) => {
    const bent = 1 - smooth(-1.42, -1.3, point.y)
    return [[boneName.foot(side), bent], ...legWeigh(point).map(([bone, weight]): [string, number] => [bone, weight * (1 - bent)])]
  }
  sculptor.grid(
    (u, v, target) => leg(u * TURN, lerp(-1.25, -1.5, v), 0.012 * Math.sqrt(Math.min(v / 0.05, 1)) - 0.012 * v, target),
    { columns: 28, rows: 10, swatch: SWATCH.suit, weigh: ankle, closed: true },
  )
  cuff(sculptor, leg, -1.27, { swatch: SWATCH.joint, weigh: ankle, tall: 0.075, thick: 0.026, columns: 34 })
  sculptor.tube((t, target) => leg(t * TURN, -1.27, 0.0235, target), { radius: 0.0046, segments: 38, sides: 5, swatch: SWATCH.accent, weigh: ankle, closed: true })

  /** Titik di garis tepi sepatu dilihat dari atas; ujungnya sedikit mengarah ke luar. */
  const put = (across: number, y: number, z: number, target: Vector3) =>
    target.set(x + across + side * Math.max(z, 0) * 0.08, GROUND_Y + y + 0.018 * smooth(0.17, TOE, z) ** 1.5, z)
  const along = (v: number, extra: number) => lerp(HEEL - extra, TOE + extra, 0.5 - 0.5 * Math.cos(v * Math.PI))
  const body = (angle: number, z: number, lift: number, target: Vector3) => {
    const [width, tall] = BOOT(z)
    const ring = ringPoint(angle, width + lift, tall - SOLE_HEIGHT * 0.6 + lift, 0.0001, 2.5)
    put(ring.x, SOLE_HEIGHT * 0.6 + ring.z, z, target)
    target.z = Math.min(z, TOE - BLUNT)
  }
  sculptor.grid((u, v, target) => body(u * TURN, along(v, 0), 0, target), { columns: 28, rows: 26, swatch: SWATCH.suit, weigh, closed: true })
  // Sol: lapisan atas yang rata, lalu tapak bergerigi di bawahnya.
  const sole = (low: number, high: number, grow: number, teeth: number, swatch: number, rows: number) =>
    sculptor.grid(
      (u, v, target) => {
        const z = along(v, grow)
        const bite = teeth * Math.tanh(3 * Math.sin(z * 118))
        const width = BOOT(Math.min(Math.max(z, HEEL), TOE))[0] + (grow + bite) * Math.sqrt(Math.max(1 - ((v - 0.5) * 2) ** 8, 0))
        const ring = ringPoint(u * TURN, width, (high - low) / 2, (high - low) / 2, 6)
        put(ring.x, (low + high) / 2 + ring.z, z, target)
        target.z = Math.min(z, TOE + grow - BLUNT)
      },
      { columns: 18, rows, swatch, weigh, closed: true },
    )
  sole(0.034, SOLE_HEIGHT, 0.013, 0, SWATCH.joint, 26)
  sole(0, 0.044, 0.009, 0.0045, SWATCH.rubber, 56)
  // Pelindung ujung dan dua pita dengan gesper.
  sculptor.grid(
    (u, v, target) => {
      const ahead = Math.sin((v * Math.PI) / 2)
      body(lerp(-1.57, 1.57, u), lerp(0.2, TOE, ahead), 0.01 * Math.sqrt(Math.min(v / 0.1, 1) * (1 - v ** 6)), target)
      target.z += 0.009 * ahead
    },
    { columns: 22, rows: 14, swatch: SWATCH.panel, weigh },
  )
  for (const z of [0.068, 0.135]) {
    sculptor.grid(patch((across, down, lift, target) => body(across * 1.52, z + down * 0.02, lift, target), 0.011), {
      columns: 22,
      rows: 8,
      swatch: SWATCH.joint,
      weigh,
    })
    const [width, tall] = BOOT(z)
    block(sculptor, {
      at: [x + side * (width * 0.72 + z * 0.08), GROUND_Y + tall * 0.86, z],
      half: [0.02, 0.016, 0.017],
      turn: side * 0.9,
      tilt: -0.7,
      swatch: SWATCH.metal,
      weigh,
      columns: 12,
    })
  }
}
