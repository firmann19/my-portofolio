import { MathUtils, type Vector3 } from 'three'
import { addGear } from './gear'
import { addHelmet, addNeckRing } from './helmet'
import { SWATCH } from './material'
import { block } from './parts'
import { profile, ringPoint, Sculptor, type Weigh } from './sculpt'
import { boneName, FINGERS, SHOULDER, THUMB, THUMB_TILT, WRIST_Y, type FingerShape, type Rig, type Side } from './skeleton'
import { addLegs, addSleeve, addTorso } from './suit'
import { only, SIDES, smooth } from './weights'

const { lerp } = MathUtils

/** Seluruh badan Arka dalam satu geometri berkerangka. */
export function sculptBody(rig: Rig) {
  const sculptor = new Sculptor(rig.skeleton.bones)
  addHelmet(sculptor)
  addNeckRing(sculptor)
  addTorso(sculptor)
  addLegs(sculptor)
  for (const side of SIDES) {
    addSleeve(sculptor, side)
    addHand(sculptor, side)
  }
  addGear(sculptor)
  return sculptor.finish()
}

function addHand(sculptor: Sculptor, side: Side) {
  const x = SHOULDER.x * side
  const z0 = SHOULDER.z
  const foreArm = boneName.foreArm(side)
  const hand = boneName.hand(side)
  const wristWeights: Weigh = ({ y }) => {
    const bent = 1 - smooth(WRIST_Y - 0.02, WRIST_Y + 0.02, y)
    return [[hand, bent], [foreArm, 1 - bent]]
  }
  // Manset sarung tangan: melebar ke arah lengan dan masuk ke cincin pergelangan.
  sculptor.grid(
    (u, v, target) => {
      const angle = u * Math.PI * 2
      const fold = 0.0042 * Math.cos(v * Math.PI * 6)
      const wide = lerp(0.079, 0.043, smooth(0, 1, v)) + fold
      target.set(x + Math.sin(angle) * wide, lerp(0.01, -0.095, v), z0 + Math.cos(angle) * wide * 1.14)
    },
    { columns: 22, rows: 16, swatch: SWATCH.joint, weigh: wristWeights, closed: true },
  )
  const palm = profile([
    [-0.17, 0, 0, 0],
    [-0.166, 0.026, 0.066, 0],
    [-0.15, 0.037, 0.08, 0],
    [-0.11, 0.046, 0.083, 0],
    [-0.06, 0.049, 0.075, 0],
    [-0.022, 0.044, 0.056, 0],
    [-0.012, 0, 0, 0],
  ])
  sculptor.grid(
    (u, v, target) => {
      const y = lerp(-0.012, -0.17, v)
      const [thick, wide] = palm(y)
      const ring = ringPoint(u * Math.PI * 2, thick, wide, wide, 2.5)
      target.set(x + ring.x, WRIST_Y + y, z0 + ring.z)
    },
    { columns: 20, rows: 16, swatch: SWATCH.joint, weigh: only(hand), closed: true },
  )
  // Pelat punggung tangan, di sisi luar.
  sculptor.grid(
    (u, v, target) => {
      const across = (side === 1 ? 1 - u : u) * 2 - 1
      const down = v * 2 - 1
      const edge = Math.max(1 - Math.max(Math.abs(across), Math.abs(down)) ** 8, 0)
      const y = -0.088 - down * 0.044
      const [thick, wide] = palm(y)
      const z = across * wide * 0.72
      target.set(
        x + side * (thick * (1 - Math.abs(z / wide) ** 2.5) ** 0.4 + 0.009 * Math.sqrt(edge) - 0.001),
        WRIST_Y + y,
        z0 + z,
      )
    },
    { columns: 10, rows: 8, swatch: SWATCH.panel, weigh: only(hand) },
  )
  FINGERS.forEach((finger, index) => addFinger(sculptor, side, finger, index, 0))
  addFinger(sculptor, side, THUMB, FINGERS.length, THUMB_TILT)
}

function addFinger(sculptor: Sculptor, side: Side, shape: FingerShape, index: number, tilt: number) {
  const thumb = tilt !== 0
  const x = SHOULDER.x * side - (thumb ? 0.006 * side : 0)
  const y0 = WRIST_Y + shape.y
  const z0 = SHOULDER.z + shape.z
  const [first, second] = shape.lengths
  const total = first + second
  const start = -0.012
  /** Titik di jari: s sepanjang jari, lalu melingkar. */
  const at = (s: number, radius: number, angle: number, target: Vector3) => {
    const across = Math.cos(angle) * radius
    target.set(
      x + Math.sin(angle) * radius,
      y0 - Math.cos(tilt) * s + Math.sin(tilt) * across,
      z0 + Math.sin(tilt) * s + Math.cos(tilt) * across,
    )
  }
  const bones = [boneName.finger(side, index, 0), boneName.finger(side, index, 1)]
  const weigh: Weigh = (point) => {
    const s = (y0 - point.y) * Math.cos(tilt) + (point.z - z0) * Math.sin(tilt)
    const bent = smooth(first - 0.007, first + 0.007, s)
    return [[bones[0], 1 - bent], [bones[1], bent]]
  }
  sculptor.grid(
    (u, v, target) => {
      // Baris dirapatkan di ujung supaya ujung jarinya bulat.
      const s = lerp(start, total, Math.sin((v * Math.PI) / 2) ** 0.9)
      const taper = lerp(1, 0.78, s / total)
      const tip = Math.sqrt(Math.max(1 - Math.max((s - total + 0.018) / 0.018, 0) ** 2, 0))
      const waist = 1 - 0.14 * Math.exp(-(((s - first) / 0.007) ** 2))
      at(s, shape.radius * taper * tip * waist, u * Math.PI * 2, target)
    },
    { columns: 10, rows: 15, swatch: SWATCH.joint, weigh, closed: true },
  )
  if (thumb) return
  // Bantalan di punggung ruas pertama.
  block(sculptor, {
    at: [x + side * shape.radius * 0.8, y0 - first * 0.52, z0],
    half: [shape.radius * 0.72, first * 0.34, 0.0095],
    turn: (side * Math.PI) / 2,
    swatch: SWATCH.panel,
    weigh: only(bones[0]),
    columns: 12,
  })
}
