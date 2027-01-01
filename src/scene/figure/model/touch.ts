import { BoxGeometry, Mesh, type Bone } from 'three'
import { ANKLE_Y, CHEST_Y, ELBOW_Y, GROUND_Y, HEAD_Y, HIP_Y, HIPS_Y, KNEE_Y, SHOULDER, WRIST_Y, type Rig, type Side } from './skeleton'

const shape = new BoxGeometry()

/** Kotak sentuh yang tidak digambar tetapi ikut tulangnya, jadi area kliknya selalu sama dengan siluet Arka. */
export function addTouchShapes(rig: Rig) {
  /** Dari `top` ke `bottom` di sikap awal; `origin` adalah tinggi tulangnya di sikap itu. */
  const box = (bone: Bone, origin: number, top: number, bottom: number, wide: number, deep: number, z = 0) => {
    const mesh = new Mesh(shape)
    mesh.name = 'touch'
    mesh.visible = false
    mesh.scale.set(wide, top - bottom, deep)
    mesh.position.set(0, (top + bottom) / 2 - origin, z)
    bone.add(mesh)
  }
  box(rig.head, HEAD_Y, 1.61, 1.08, 0.54, 0.5)
  box(rig.chest, CHEST_Y, 1.2, 0.3, 0.8, 0.8, -0.12)
  box(rig.hips, HIPS_Y, 0.45, -0.24, 0.72, 0.5)
  for (const side of [1, -1] as Side[]) {
    const { upper, lower, hand } = rig.arms[side]
    box(upper, SHOULDER.y, 1.02, ELBOW_Y, 0.3, 0.3)
    box(lower, ELBOW_Y, ELBOW_Y + 0.05, WRIST_Y, 0.25, 0.25)
    box(hand, WRIST_Y, WRIST_Y, WRIST_Y - 0.28, 0.12, 0.18)
    const leg = rig.legs[side]
    box(leg.upper, HIP_Y, HIP_Y, KNEE_Y, 0.36, 0.38)
    box(leg.lower, KNEE_Y, KNEE_Y, ANKLE_Y, 0.32, 0.34)
    box(leg.foot, ANKLE_Y, ANKLE_Y + 0.12, GROUND_Y, 0.25, 0.5, 0.08)
  }
}

export const dropTouchShapes = (rig: Rig) =>
  rig.root.traverse((bone) => bone.children.filter((child) => child.name === 'touch').forEach((child) => bone.remove(child)))
