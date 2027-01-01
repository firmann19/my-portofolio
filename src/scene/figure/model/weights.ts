import { MathUtils, type Vector3 } from 'three'
import type { Weigh, Weights } from './sculpt'
import { boneName, ELBOW_Y, KNEE_Y, type Side } from './skeleton'

export const SIDES: Side[] = [1, -1]
export const smooth = (from: number, to: number, value: number) => MathUtils.smoothstep(value, from, to)

export const only = (bone: string): Weigh => () => [[bone, 1]]

/** Pinggang lentur di antara cangkang dada dan panggul. */
export function torsoWeights({ y }: Vector3): Weights {
  const chest = smooth(0.32, 0.47, y)
  const hips = 1 - smooth(0.22, 0.34, y)
  return [
    ['chest', chest],
    ['spine', Math.max(1 - chest - hips, 0)],
    ['hips', hips],
  ]
}

export const sleeveWeights = (side: Side): Weigh => ({ y }) => {
  const elbow = 1 - smooth(ELBOW_Y - 0.12, ELBOW_Y + 0.12, y)
  const cap = smooth(0.84, 0.97, y) * 0.7
  return [
    [boneName.shoulder(side), cap],
    [boneName.upperArm(side), (1 - cap) * (1 - elbow)],
    [boneName.foreArm(side), elbow],
  ]
}

export const legWeights = (side: Side): Weigh => ({ y }) => {
  const knee = 1 - smooth(KNEE_Y - 0.12, KNEE_Y + 0.12, y)
  const pelvis = smooth(-0.08, 0.13, y)
  return [
    ['hips', pelvis],
    [boneName.thigh(side), (1 - pelvis) * (1 - knee)],
    [boneName.shin(side), knee],
  ]
}

/** Leher lentur, yang ikut berputar sedikit demi sedikit dari dada ke kepala. */
export const neckWeights = (headFrom: number, headTo: number, chestFrom: number, chestTo: number): Weigh => ({ y }) => {
  const head = smooth(headFrom, headTo, y)
  const chest = 1 - smooth(chestFrom, chestTo, y)
  return [['head', head], ['chest', chest], ['neck', Math.max(1 - head - chest, 0)]]
}
