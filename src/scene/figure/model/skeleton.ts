import { Bone, Matrix4, Skeleton } from 'three'

/** 1 = sisi +x, yaitu kiri Arka karena ia menghadap +z. */
export type Side = 1 | -1

/*
 * Ukuran rangka Arka pada sikap awal: berdiri tegak, lengan lurus ke bawah, telapak menghadap paha.
 * Tinggi totalnya 3.2 satuan, kira-kira tujuh kali tinggi kepala.
 */
export const HIPS_Y = 0.12
const SPINE_Y = 0.34
export const CHEST_Y = 0.62
const NECK_Y = 1.06
export const HEAD_Y = 1.185
export const SHOULDER = { x: 0.448, y: 0.95, z: -0.012 }
export const ELBOW_Y = 0.4
export const WRIST_Y = -0.065
export const HIP_X = 0.146
export const HIP_Y = 0.06
export const KNEE_Y = -0.69
export const ANKLE_Y = -1.45
export const GROUND_Y = -1.6
export interface FingerShape {
  /** Letak pangkal terhadap pergelangan. */
  y: number
  z: number
  /** Panjang ruas pertama dan kedua. */
  lengths: [number, number]
  radius: number
}

export const FINGERS: FingerShape[] = [
  { y: -0.142, z: 0.057, lengths: [0.068, 0.056], radius: 0.0246 },
  { y: -0.15, z: 0.0194, lengths: [0.074, 0.061], radius: 0.0252 },
  { y: -0.146, z: -0.0194, lengths: [0.07, 0.057], radius: 0.0246 },
  { y: -0.134, z: -0.055, lengths: [0.056, 0.048], radius: 0.0224 },
]
export const THUMB: FingerShape = { y: -0.045, z: 0.042, lengths: [0.068, 0.052], radius: 0.0278 }
/** Ibu jari tumbuh miring ke depan. */
export const THUMB_TILT = 0.62

interface ArmBones {
  shoulder: Bone
  upper: Bone
  lower: Bone
  hand: Bone
  /** Empat jari lalu ibu jari; masing-masing dua ruas. */
  fingers: [Bone, Bone][]
}

interface LegBones {
  upper: Bone
  lower: Bone
  foot: Bone
}

export interface Rig {
  root: Bone
  hips: Bone
  spine: Bone
  chest: Bone
  neck: Bone
  head: Bone
  arms: Record<Side, ArmBones>
  legs: Record<Side, LegBones>
  /** Perlengkapan yang mengayun: selang di samping dada dan kantung di sabuk. */
  loose: Record<Side, { hose: Bone; gear: Bone }>
  skeleton: Skeleton
}

/** Nomor tulang di rangka, dipakai saat memberi bobot pada bentuknya. */
type BoneName = string

const suffix = (side: Side) => (side === 1 ? 'L' : 'R')
export const boneName = {
  shoulder: (side: Side) => `shoulder${suffix(side)}`,
  upperArm: (side: Side) => `upperArm${suffix(side)}`,
  foreArm: (side: Side) => `foreArm${suffix(side)}`,
  hand: (side: Side) => `hand${suffix(side)}`,
  finger: (side: Side, finger: number, joint: number) => `finger${finger}${joint}${suffix(side)}`,
  thigh: (side: Side) => `thigh${suffix(side)}`,
  shin: (side: Side) => `shin${suffix(side)}`,
  foot: (side: Side) => `foot${suffix(side)}`,
  hose: (side: Side) => `hose${suffix(side)}`,
  gear: (side: Side) => `gear${suffix(side)}`,
}

export function createRig(): Rig {
  const bones: Bone[] = []
  /** Tempat setiap tulang pada sikap awal, terhadap titik nol Arka. */
  const origins = new Map<Bone, [number, number, number]>()

  const add = (name: BoneName, parent: Bone | null, x: number, y: number, z: number) => {
    const bone = new Bone()
    bone.name = name
    const [px, py, pz] = parent ? origins.get(parent)! : [0, 0, 0]
    bone.position.set(x - px, y - py, z - pz)
    parent?.add(bone)
    origins.set(bone, [x, y, z])
    bones.push(bone)
    return bone
  }

  const root = add('root', null, 0, 0, 0)
  const hips = add('hips', root, 0, HIPS_Y, 0)
  const spine = add('spine', hips, 0, SPINE_Y, 0)
  const chest = add('chest', spine, 0, CHEST_Y, 0)
  const neck = add('neck', chest, 0, NECK_Y, -0.02)
  const head = add('head', neck, 0, HEAD_Y, 0)

  // Ruas lengan dan kaki sengaja sejajar, bukan bertingkat: IK menulis letaknya langsung.
  const arm = (side: Side): ArmBones => {
    const x = SHOULDER.x * side
    const shoulder = add(boneName.shoulder(side), chest, x * 0.3, SHOULDER.y, SHOULDER.z)
    const upper = add(boneName.upperArm(side), chest, x, SHOULDER.y, SHOULDER.z)
    const lower = add(boneName.foreArm(side), chest, x, ELBOW_Y, SHOULDER.z)
    const hand = add(boneName.hand(side), chest, x, WRIST_Y, SHOULDER.z)
    const fingers = [...FINGERS, THUMB].map((finger, index): [Bone, Bone] => {
      const y = WRIST_Y + finger.y
      const z = SHOULDER.z + finger.z
      const thumb = index === FINGERS.length
      const first = add(boneName.finger(side, index, 0), hand, x - (thumb ? 0.006 * side : 0), y, z)
      const reach = finger.lengths[0]
      const tilt = thumb ? THUMB_TILT : 0
      const second = add(
        boneName.finger(side, index, 1),
        first,
        x - (thumb ? 0.006 * side : 0),
        y - Math.cos(tilt) * reach,
        z + Math.sin(tilt) * reach,
      )
      return [first, second]
    })
    return { shoulder, upper, lower, hand, fingers }
  }
  const leg = (side: Side): LegBones => ({
    upper: add(boneName.thigh(side), root, HIP_X * side, HIP_Y, 0),
    lower: add(boneName.shin(side), root, HIP_X * side, KNEE_Y, 0),
    foot: add(boneName.foot(side), root, HIP_X * side, ANKLE_Y, 0),
  })
  const arms = { 1: arm(1), [-1]: arm(-1) } as Record<Side, ArmBones>
  const legs = { 1: leg(1), [-1]: leg(-1) } as Record<Side, LegBones>
  const swing = (side: Side) => ({
    hose: add(boneName.hose(side), chest, 0.4 * side, 0.42, 0),
    gear: add(boneName.gear(side), hips, 0.24 * side, 0.22, 0.1),
  })
  const loose = { 1: swing(1), [-1]: swing(-1) } as Rig['loose']

  const inverses = bones.map((bone) => {
    const [x, y, z] = origins.get(bone)!
    return new Matrix4().makeTranslation(-x, -y, -z)
  })
  return { root, hips, spine, chest, neck, head, arms, legs, loose, skeleton: new Skeleton(bones, inverses) }
}
