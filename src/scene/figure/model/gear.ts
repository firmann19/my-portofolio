import { MathUtils, Vector3 } from 'three'
import { SCREEN, SWATCH, TERMINAL } from './material'
import { block, cuff, patch, TURN, type Limb } from './parts'
import { curve, ringPoint, type Point, type Sculptor, type Weigh } from './sculpt'
import { boneName, type Side } from './skeleton'
import { beltPoint, shellDepth, shoulderHeight, sleevePoint, trouserPoint } from './suit'
import { legWeights, only, SIDES, sleeveWeights, smooth } from './weights'

const { lerp } = MathUtils
const chest = only('chest')

/** Semua perlengkapan Arka: ransel, selang, harnes, unit dada, sabuk, dan alat di lengan serta paha. */
export function addGear(sculptor: Sculptor) {
  addPack(sculptor)
  addHarness(sculptor)
  addChestUnit(sculptor)
  addBelt(sculptor)
  addTerminal(sculptor)
  addThighGear(sculptor)
  addShoulderMark(sculptor)
}

/** Titik di permukaan sebuah bagian badan, untuk menempelkan sebuah benda. */
function onto(limb: Limb, angle: number, y: number, lift: number): Point {
  const point = new Vector3()
  limb(angle, y, lift, point)
  return [point.x, point.y, point.z]
}

/** Ransel penunjang hidup. Dari depan ia terlihat di atas kedua bahu dan di samping pinggang. */
function addPack(sculptor: Sculptor) {
  const box = (at: Point, half: Point, swatch: number, square = 7, soft = 0.6) =>
    block(sculptor, { at, half, swatch, weigh: chest, square, soft, columns: 24 })
  box([0, 0.75, -0.36], [0.335, 0.45, 0.155], SWATCH.shell, 7, 0.5)
  // Rangka grafit di sekelilingnya.
  for (const [z, wide] of [[-0.225, 0.352], [-0.47, 0.34]]) {
    sculptor.tube(
      (t, target) => {
        const ring = ringPoint(t * TURN, wide, 0.468, 0.468, 7)
        target.set(ring.x, 0.75 + ring.z, z)
      },
      { radius: 0.019, segments: 64, sides: 7, swatch: SWATCH.joint, weigh: chest, closed: true },
    )
  }
  // Tabung di kedua sisi, palka belakang dengan kisi, dan modul di atas serta di bawah.
  for (const side of SIDES) {
    box([side * 0.365, 0.66, -0.36], [0.056, 0.25, 0.08], SWATCH.panel, 5, 0.9)
    for (const y of [0.52, 0.8]) box([side * 0.367, y, -0.36], [0.061, 0.018, 0.085], SWATCH.joint, 5, 0.5)
  }
  box([0, 1.205, -0.35], [0.19, 0.055, 0.1], SWATCH.panel)
  box([0, 0.87, -0.51], [0.225, 0.2, 0.028], SWATCH.panel)
  box([0, 0.87, -0.527], [0.185, 0.16, 0.022], SWATCH.joint)
  for (const y of [0.97, 0.92, 0.87, 0.82, 0.77]) {
    sculptor.tube((t, target) => target.set(lerp(-0.14, 0.14, t), y, -0.549), { radius: 0.009, segments: 6, sides: 6, swatch: SWATCH.rubber, weigh: chest })
  }
  box([0, 0.48, -0.515], [0.2, 0.09, 0.03], SWATCH.panel)
  box([0.12, 0.48, -0.545], [0.03, 0.03, 0.012], SWATCH.accent, 2)

  // Lampu status dan antena, keduanya terlihat dari depan.
  box([0.292, 1.165, -0.2], [0.036, 0.036, 0.022], SWATCH.joint, 3)
  box([0.292, 1.165, -0.18], [0.019, 0.019, 0.012], SWATCH.glow, 2, 0.8)
  box([-0.298, 1.21, -0.27], [0.03, 0.045, 0.03], SWATCH.joint, 4)
  sculptor.tube((t, target) => target.set(-0.298 - 0.045 * t, lerp(1.22, 1.53, t), -0.27), {
    radius: (t) => lerp(0.0085, 0.0045, t),
    segments: 10,
    sides: 6,
    swatch: SWATCH.metal,
    weigh: chest,
  })
  box([-0.344, 1.535, -0.27], [0.013, 0.018, 0.013], SWATCH.accent, 2, 1)

  // Selang bergelombang dari ransel, di bawah lengan, ke sambungan di dada.
  for (const side of SIDES) {
    const path = curve([
      [0.24, 0.535, 0.185],
      [0.285, 0.515, 0.262],
      [0.375, 0.45, 0.22],
      [0.415, 0.415, 0.08],
      [0.415, 0.415, -0.08],
      [0.385, 0.43, -0.2],
      [0.31, 0.45, -0.29],
    ] satisfies Point[])
    // Ujungnya menempel; tengahnya mengayun bersama tulangnya sendiri.
    const loose: Weigh = ({ x, z }) => {
      const free = smooth(0.29, 0.38, Math.abs(x)) * (1 - smooth(0.12, 0.24, z)) * smooth(-0.26, -0.12, z)
      return [[boneName.hose(side), free], ['chest', 1 - free]]
    }
    sculptor.tube(
      (t, target) => {
        const [x, y, z] = path(t)
        target.set(side * x, y, z)
      },
      { radius: (t) => 0.0235 + 0.0032 * Math.sin(t * TURN * 24), segments: 120, sides: 8, swatch: side === 1 ? SWATCH.accent : SWATCH.rubber, weigh: loose },
    )
    const turn = side * 0.62
    block(sculptor, { at: [side * 0.222, 0.538, 0.172], half: [0.046, 0.046, 0.03], turn, square: 2.6, swatch: SWATCH.joint, weigh: chest, columns: 22 })
    block(sculptor, { at: [side * 0.24, 0.536, 0.198], half: [0.036, 0.036, 0.018], turn, square: 2, swatch: SWATCH.metal, weigh: chest, columns: 22 })
  }
}

/** Harnes: tali dari ransel lewat atas bahu ke unit dada, lalu turun ke tepi cangkang. */
function addHarness(sculptor: Sculptor) {
  for (const side of SIDES) {
    sculptor.grid(
      patch((across, down, lift, target) => {
        const turn = ((down + 1) / 2) * Math.PI
        const climb = Math.sin(turn)
        const x = lerp(turn < Math.PI / 2 ? 0.128 : 0.2, 0.292, climb ** 1.5) + across * 0.032
        const y = lerp(turn < Math.PI / 2 ? 0.74 : 0.82, shoulderHeight(x), climb)
        target.set(side * x, y + lift * climb, turn < Math.PI / 2 ? shellDepth(x, y) + lift : shellDepth(x, y, false) - lift)
      }, 0.015),
      { columns: 8, rows: 36, swatch: SWATCH.joint, weigh: chest, flip: side === 1 },
    )
    // Gesper di tiap tali.
    const at = { x: 0.222, y: 0.885 }
    block(sculptor, { at: [side * at.x, at.y, shellDepth(at.x, at.y) + 0.014], half: [0.042, 0.02, 0.012], turn: side * 0.3, tilt: -0.35, roll: side * -0.42, swatch: SWATCH.metal, weigh: chest, columns: 18 })
    sculptor.grid(
      patch((across, down, lift, target) => {
        const y = lerp(0.6, 0.462, (down + 1) / 2)
        const x = lerp(0.105, 0.128, (down + 1) / 2) + across * 0.026
        target.set(side * x, y, shellDepth(x, y) + lift)
      }, 0.02),
      { columns: 8, rows: 10, swatch: SWATCH.joint, weigh: chest, flip: side === -1 },
    )
  }
}

/** Unit kendali di dada: editor kecil, dua kenop, tiga sakelar, dan lampu. */
function addChestUnit(sculptor: Sculptor) {
  const box = (x: number, y: number, half: Point, z: number, swatch: number, square = 6, columns = 28) =>
    block(sculptor, { at: [x, y, z], half, swatch, weigh: chest, square, columns })
  box(0, 0.685, [0.17, 0.106, 0.05], 0.252, SWATCH.joint, 6, 36)
  box(0, 0.685, [0.158, 0.094, 0.05], 0.258, SWATCH.panel, 7, 36)
  box(SCREEN.x, SCREEN.y, [SCREEN.width + 0.011, SCREEN.height + 0.011, 0.012], 0.3, SWATCH.joint, 9)
  box(SCREEN.x, SCREEN.y, [SCREEN.width, SCREEN.height, 0.012], 0.3025, SWATCH.screen, 11)
  for (const y of [0.742, 0.692]) {
    box(0.108, y, [0.021, 0.021, 0.016], 0.312, SWATCH.metal, 2, 18)
    box(0.108, y + 0.01, [0.003, 0.009, 0.004], 0.327, SWATCH.joint, 4, 8)
  }
  for (const x of [0.082, 0.108, 0.134]) box(x, 0.64, [0.008, 0.017, 0.012], 0.311, x === 0.134 ? SWATCH.accent : SWATCH.metal, 4, 12)
  box(0.108, 0.609, [0.03, 0.0055, 0.006], 0.308, SWATCH.glow, 4, 12)
}

/** Sabuk alat dengan gesper, kantung, dan karabiner bertali. */
function addBelt(sculptor: Sculptor) {
  const hips = only('hips')
  cuff(sculptor, beltPoint, 0.225, { swatch: SWATCH.joint, weigh: hips, tall: 0.094, thick: 0.026, columns: 56 })
  block(sculptor, { at: [0, 0.225, 0.217], half: [0.062, 0.05, 0.02], swatch: SWATCH.metal, weigh: hips, columns: 26 })
  block(sculptor, { at: [0, 0.225, 0.228], half: [0.044, 0.033, 0.016], swatch: SWATCH.panel, weigh: hips, columns: 26 })
  block(sculptor, { at: [0, 0.225, 0.243], half: [0.006, 0.02, 0.005], roll: -0.3, swatch: SWATCH.accent, weigh: hips, columns: 10 })

  // Pinggul menyempit di belakang, jadi kantung belakang butuh jarak yang lebih kecil agar menempel.
  const pouch = (angle: number, half: Point, y: number, gap = 0.018) => {
    const side: Side = angle > 0 ? 1 : -1
    const weigh: Weigh = (point) => {
      const free = 1 - smooth(0.14, 0.25, point.y)
      return [[boneName.gear(side), free], ['hips', 1 - free]]
    }
    const [wide, tall, deep] = half
    const at = onto(beltPoint, angle, y, deep + gap)
    const front = (out: number, up: number): Point => [at[0] + Math.sin(angle) * out, y + up, at[2] + Math.cos(angle) * out]
    block(sculptor, { at, half, turn: angle, swatch: SWATCH.panel, weigh, columns: 24, square: 6 })
    block(sculptor, { at: front(0.004, tall * 0.62), half: [wide + 0.005, tall * 0.46, deep + 0.004], turn: angle, swatch: SWATCH.joint, weigh, columns: 24 })
    block(sculptor, { at: front(deep + 0.007, tall * 0.3), half: [0.011, 0.011, 0.006], turn: angle, square: 2, swatch: SWATCH.metal, weigh, columns: 12 })
  }
  pouch(-0.66, [0.062, 0.088, 0.036], 0.15)
  pouch(0.5, [0.05, 0.066, 0.032], 0.17)
  pouch(-2.15, [0.07, 0.08, 0.036], 0.155, -0.027)
  pouch(2.15, [0.07, 0.08, 0.036], 0.155, -0.027)

  // Karabiner di pinggul kanannya, dengan tali tembaga yang melengkung ke belakang.
  const loose: Weigh = (point) => {
    const free = 1 - smooth(0.1, 0.2, point.y)
    return [[boneName.gear(-1), free], ['hips', 1 - free]]
  }
  const hook = onto(beltPoint, -1.16, 0.15, 0.034)
  sculptor.tube(
    (t, target) => {
      const ring = ringPoint(t * TURN, 0.024, 0.046, 0.046, 2.6)
      target.set(hook[0] - ring.x * 0.35, hook[1] + ring.z, hook[2] + ring.x)
    },
    { radius: 0.0075, segments: 30, sides: 7, swatch: SWATCH.metal, weigh: loose, closed: true },
  )
  const cord = curve([hook, onto(beltPoint, -1.25, 0.03, 0.05), onto(beltPoint, -1.55, -0.03, 0.062), onto(beltPoint, -1.95, 0.05, 0.06), onto(beltPoint, -2.15, 0.2, 0.03)])
  sculptor.tube((t, target) => target.set(...cord(t)), { radius: 0.0088, segments: 30, sides: 7, swatch: SWATCH.accent, weigh: loose })
}

/** Terminal kecil di lengan bawah kirinya, terikat dua pita. */
function addTerminal(sculptor: Sculptor) {
  const side: Side = 1
  const weigh = only(boneName.foreArm(side))
  const sleeve = sleevePoint(side)
  const { turn, width, height } = TERMINAL
  const out = (reach: number): Point => [TERMINAL.x + Math.sin(turn) * reach, TERMINAL.y, TERMINAL.z + Math.cos(turn) * reach]
  for (const y of [TERMINAL.y + 0.055, TERMINAL.y - 0.055]) cuff(sculptor, sleeve, y, { swatch: SWATCH.joint, weigh: sleeveWeights(side), tall: 0.032, thick: 0.012 })
  block(sculptor, { at: out(0), half: [width + 0.017, height + 0.017, 0.024], turn, swatch: SWATCH.joint, weigh, columns: 28 })
  block(sculptor, { at: out(0.016), half: [width, height, 0.012], turn, square: 10, swatch: SWATCH.screen, weigh, columns: 28 })
}

/** Sarung alat di paha kanan dan saku besar di paha kiri. */
function addThighGear(sculptor: Sculptor) {
  for (const side of SIDES) {
    const limb = trouserPoint(side)
    const weigh = legWeights(side)
    const thigh = only(boneName.thigh(side))
    const angle = side * (side === 1 ? 1.02 : 1.3)
    const put = (y: number, lift: number) => onto(limb, angle, y, lift)
    const strap = (y: number) => cuff(sculptor, limb, y, { swatch: SWATCH.joint, weigh, tall: 0.042, thick: 0.02, columns: 36 })
    if (side === 1) {
      strap(-0.33)
      block(sculptor, { at: put(-0.33, 0.022), half: [0.082, 0.105, 0.036], turn: angle, swatch: SWATCH.panel, weigh: thigh, columns: 26 })
      block(sculptor, { at: put(-0.262, 0.026), half: [0.087, 0.04, 0.038], turn: angle, swatch: SWATCH.joint, weigh: thigh, columns: 26 })
      block(sculptor, { at: put(-0.29, 0.064), half: [0.013, 0.013, 0.008], turn: angle, square: 2, swatch: SWATCH.metal, weigh: thigh, columns: 12 })
    } else {
      strap(-0.29)
      strap(-0.4)
      block(sculptor, { at: put(-0.345, 0.026), half: [0.058, 0.115, 0.042], turn: angle, swatch: SWATCH.panel, weigh: thigh, columns: 26 })
      block(sculptor, { at: put(-0.2, 0.034), half: [0.026, 0.062, 0.024], turn: angle, square: 3, swatch: SWATCH.metal, weigh: thigh, columns: 18 })
      block(sculptor, { at: put(-0.212, 0.034), half: [0.03, 0.014, 0.028], turn: angle, square: 3, swatch: SWATCH.accent, weigh: thigh, columns: 18 })
      block(sculptor, { at: put(-0.345, 0.066), half: [0.02, 0.05, 0.008], turn: angle, swatch: SWATCH.joint, weigh: thigh, columns: 14 })
    }
  }
}

/** Lambang </> di pelindung bahu kirinya, dan saku kecil di lengan kanan. */
function addShoulderMark(sculptor: Sculptor) {
  const middle = { angle: 0.8, y: 0.842 }
  const sleeve = sleevePoint(1)
  const weigh = sleeveWeights(1)
  const place = (x: number, y: number, lift: number, target: Vector3) => sleeve(middle.angle + x / 0.15, middle.y + y, 0.0175 + lift, target)
  sculptor.grid(patch((across, down, lift, target) => place(across * 0.064, -down * 0.043, lift, target), 0.008), {
    columns: 16,
    rows: 12,
    swatch: SWATCH.joint,
    weigh,
  })
  const strokes: [number, number, number, number][] = [
    [-0.024, 0.019, -0.045, 0],
    [-0.045, 0, -0.024, -0.019],
    [0.009, 0.024, -0.009, -0.024],
    [0.024, 0.019, 0.045, 0],
    [0.045, 0, 0.024, -0.019],
  ]
  for (const [x0, y0, x1, y1] of strokes) {
    sculptor.tube((t, target) => place(lerp(x0, x1, t), lerp(y0, y1, t), 0.007, target), { radius: 0.0044, segments: 4, sides: 6, swatch: SWATCH.accent, weigh })
  }
  const pocket = sleevePoint(-1)
  const loose = sleeveWeights(-1)
  block(sculptor, { at: onto(pocket, -0.75, 0.625, 0.012), half: [0.05, 0.062, 0.022], turn: -0.75, swatch: SWATCH.panel, weigh: loose, columns: 22 })
  block(sculptor, { at: onto(pocket, -0.75, 0.665, 0.014), half: [0.053, 0.024, 0.024], turn: -0.75, swatch: SWATCH.joint, weigh: loose, columns: 22 })
}
