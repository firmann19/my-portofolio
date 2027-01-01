import { Vector3, type Bone } from 'three'
import type { SectionId } from '@/data/portfolio'
import { TURN, type Limb } from '../model/parts'
import type { Weigh } from '../model/sculpt'
import { boneName, createRig, FINGERS, GROUND_Y, HIP_X, SHOULDER, WRIST_Y, type Side } from '../model/skeleton'
import { ELBOW_PAD, shellPoint, SHOULDER_PAD, sleevePoint, trouserPoint } from '../model/suit'
import { legWeights, only, SIDES, sleeveWeights } from '../model/weights'
import { FigureMotion, type MotionInput } from './motion'
import { HABITS } from './stances'

/** Titik terluar siluet di satu sisi: menyamping dan ke depan, dalam satuan Arka. */
type Edge = readonly [x: number, z: number]
interface Reach {
  left: readonly Edge[]
  right: readonly Edge[]
  /** Tepi kanannya di tiap ketinggian, dari RIM_LOW ke atas dengan langkah RIM_STEP. */
  rim: readonly number[]
  top: number
  bottom: number
}

const RIM_LOW = -2.2
const RIM_STEP = 0.1
const RIM_COUNT = 44

/** Titik yang lebih dekat ke kamera tampak lebih ke luar. Kemiringan ini mewakili letak Arka dari tengah sampai tepi layar. */
const VIEWS = [-0.4, -0.2, 0, 0.2, 0.4]
/** Napas dan ayunan kecil yang tidak ada di sikap diamnya. */
const SWAY = 0.012
/** Lipatan dan pita di atas kain. */
const TRIM = 0.008
const AROUND = 12
/* Batas luar bagian yang tidak punya fungsi permukaan sendiri. */
const HELMET = { y: 1.35, wide: 0.29, tall: 0.265 }
const PACK = { wide: 0.42, y: [0.3, 0.75, 1.24], z: -0.4 }
const THIGH_POCKET = { angle: 1.02, y: -0.33, thick: 0.07 }

interface Sample {
  point: Vector3
  bones: [Bone, number][]
}

/** Contoh titik di permukaan luar lengan, tangan, dan dada, dari bentuk yang sama dengan badannya. */
function samplesOf(bones: readonly Bone[]) {
  const samples: Sample[] = []
  const add = (point: Vector3, weigh: Weigh) => {
    const weights = weigh(point).filter(([, weight]) => weight > 0)
    samples.push({ point, bones: weights.map(([name, weight]) => [bones.find((bone) => bone.name === name)!, weight]) })
  }
  const touch = (limb: Limb, angle: number, y: number, lift: number, weigh: Weigh) => {
    const point = new Vector3()
    limb(angle, y, lift, point)
    add(point, weigh)
  }
  const ring = (limb: Limb, y: number, weigh: Weigh) => {
    for (let i = 0; i < AROUND; i++) touch(limb, (i / AROUND) * TURN, y, TRIM, weigh)
  }
  for (let y = 0.5; y < 1; y += 0.12) ring(shellPoint, y, only('chest'))
  for (let angle = 0; angle < TURN; angle += TURN / 12) {
    add(new Vector3(HELMET.wide * Math.cos(angle), HELMET.y + HELMET.tall * Math.sin(angle), 0), only('head'))
  }
  for (const side of SIDES) {
    const sleeve = sleevePoint(side)
    for (let y = 0; y < 0.95; y += 0.08) ring(sleeve, y, sleeveWeights(side))
    for (const { angle, y, thick } of [SHOULDER_PAD, ELBOW_PAD]) {
      for (const aside of [-0.4, 0, 0.4]) touch(sleeve, side * (angle + aside), y, thick, sleeveWeights(side))
    }
    const leg = trouserPoint(side)
    for (let y = -1.3; y < 0.2; y += 0.12) ring(leg, y, legWeights(side))
    touch(leg, side * THIGH_POCKET.angle, THIGH_POCKET.y, THIGH_POCKET.thick, legWeights(side))
    for (const z of [-0.16, 0.1, 0.32]) {
      for (const out of [-0.12, 0.12]) add(new Vector3(HIP_X * side + out, GROUND_Y, z), only(boneName.foot(side)))
    }
    for (const y of PACK.y) add(new Vector3(side * PACK.wide, y, PACK.z), only('chest'))
    FINGERS.forEach(({ y, z, lengths, radius }, finger) => {
      const x = SHOULDER.x * side + radius * side
      const tip = WRIST_Y + y - lengths[0] - lengths[1]
      add(new Vector3(x, WRIST_Y + y, SHOULDER.z + z), only(boneName.hand(side)))
      add(new Vector3(x, tip, SHOULDER.z + z), only(boneName.finger(side, finger, 1)))
    })
  }
  return samples
}

function measure(section: SectionId): Reach {
  const rig = createRig()
  const motion = new FigureMotion(rig)
  const samples = samplesOf(rig.skeleton.bones)
  const inverse = new Map(rig.skeleton.bones.map((bone, index) => [bone, rig.skeleton.boneInverses[index]]))
  const best = { [-1]: VIEWS.map((): Edge => [0, 0]), 1: VIEWS.map((): Edge => [0, 0]) } as Record<Side, Edge[]>
  const rim = Array.from({ length: RIM_COUNT }, () => -Infinity)
  let top = -Infinity
  let bottom = Infinity
  const place = new Vector3()
  const part = new Vector3()

  const collect = () => {
    rig.root.updateMatrixWorld(true)
    for (const { point, bones } of samples) {
      place.setScalar(0)
      for (const [bone, weight] of bones) {
        part.copy(point).applyMatrix4(inverse.get(bone)!).applyMatrix4(bone.matrixWorld)
        place.addScaledVector(part, weight)
      }
      const band = Math.round((place.y - RIM_LOW) / RIM_STEP)
      if (band >= 0 && band < RIM_COUNT) rim[band] = Math.max(rim[band], place.x + SWAY)
      top = Math.max(top, place.y)
      bottom = Math.min(bottom, place.y)
      for (const side of SIDES) {
        VIEWS.forEach((slope, view) => {
          const [x, z] = best[side][view]
          if (side * (place.x - x) + side * slope * (place.z - z) > 0) best[side][view] = [place.x, place.z]
        })
      }
    }
  }

  const visitor = new Vector3(0, 0.4, 12)
  const input: MotionInput = { section, eyes: 'capsules', vanish: { phase: 'here', amount: 0 }, focus: null, pointer: null, visitor }
  // Menoleh jauh ke kiri dan ke kanan ikut memutar bahunya.
  for (const pointer of [null, new Vector3(-12, 1.4, 0), new Vector3(12, 1.4, 0)]) {
    motion.settle({ ...input, pointer })
    collect()
    motion.settle({ ...input, pointer }, 'present')
    collect()
  }
  for (const habit of HABITS[section]) {
    motion.settle(input, habit)
    collect()
  }
  rig.skeleton.dispose()
  const widen = (side: Side) => best[side].map(([x, z]): Edge => [x + side * SWAY, z])
  return { left: widen(-1), right: widen(1), rim, top, bottom }
}

const known = new Map<SectionId, Reach>()

/**
 * Seberapa lebar Arka di satu section, dari semua sikap yang dipakainya di sana.
 * Susunan panel dihitung dari sini, jadi badan atau sikap yang berubah ikut menggeser panelnya.
 */
export function reachOf(section: SectionId) {
  const found = known.get(section) ?? measure(section)
  known.set(section, found)
  return found
}

/** Tepi kanan Arka di antara dua ketinggian. */
export function rimBetween({ rim }: Reach, from: number, to: number) {
  const bands = rim.slice(Math.max(Math.floor((from - RIM_LOW) / RIM_STEP), 0), Math.max(Math.ceil((to - RIM_LOW) / RIM_STEP) + 1, 0))
  return Math.max(-Infinity, ...bands)
}
