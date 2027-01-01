import { Matrix4, Vector3, type Bone } from 'three'
import { Follow } from '../../shared/follow'

/** Benda yang tergantung: tertinggal dari penggeraknya, lalu berayun kecil. Hasilnya selisih terhadap penggerak. */
export class Swing {
  private value = 0
  private velocity = 0

  step(goal: number, delta: number, still: boolean) {
    if (still) {
      this.value = goal
      this.velocity = 0
      return 0
    }
    const parts = Math.max(Math.ceil(delta * 120), 1)
    for (let i = 0; i < parts; i++) {
      this.velocity += ((goal - this.value) * 70 - this.velocity * 6) * (delta / parts)
      this.value += this.velocity * (delta / parts)
    }
    return Math.min(Math.max(this.value - goal, -0.16), 0.16)
  }
}

/** Badan yang melayang: terdorong, melambat, lalu berayun pulang ke tujuannya. */
export class Sway {
  value = 0
  private velocity = 0

  step(goal: number, delta: number) {
    const parts = Math.max(Math.ceil(delta * 120), 1)
    for (let i = 0; i < parts; i++) {
      this.velocity += ((goal - this.value) * 13 - this.velocity * 2.9) * (delta / parts)
      this.value += this.velocity * (delta / parts)
    }
  }

  /** Dorongan beruntun tidak bertumpuk: makin dekat ke `limit`, makin lemah. */
  kick(speed: number, limit: number) {
    this.velocity = Math.max(this.velocity, speed * Math.max(1 - this.value / limit, 0))
  }

  snap(value: number) {
    this.value = value
    this.velocity = 0
  }
}

/** Tiga nilai sekaligus, untuk titik dan arah. */
export class FollowVector {
  private readonly parts = [new Follow(), new Follow(), new Follow()]

  step(goal: Vector3, speed: number, delta: number, target: Vector3) {
    const [x, y, z] = this.parts
    return target.set(x.step(goal.x, speed, delta), y.step(goal.y, speed, delta), z.step(goal.z, speed, delta))
  }

  snap(goal: Vector3) {
    this.parts[0].snap(goal.x)
    this.parts[1].snap(goal.y)
    this.parts[2].snap(goal.z)
  }
}

const reach = new Vector3()
const bow = new Vector3()
const hinge = new Vector3()
const down = new Vector3()
const front = new Vector3()
const basis = new Matrix4()

/** Memutar tulang yang aslinya menjulur ke -y supaya menunjuk ke `direction`, dengan engsel di sumbu x-nya. */
function aim(bone: Bone, direction: Vector3, axis: Vector3) {
  down.copy(direction).negate()
  front.crossVectors(axis, down)
  bone.quaternion.setFromRotationMatrix(basis.makeBasis(axis, down, front))
}

/**
 * Dua ruas (lengan atas dan bawah, atau paha dan betis) menjangkau `end`.
 * Ketiga titiknya berada di ruang induk yang sama. hingeSign: 1 untuk siku, -1 untuk lutut.
 */
export function bendLimb(
  { upper, lower }: { upper: Bone; lower: Bone },
  start: Vector3,
  end: Vector3,
  pole: Vector3,
  [first, second]: readonly [number, number],
  hingeSign: 1 | -1,
) {
  reach.subVectors(end, start)
  const limit = (first + second) * 0.9995
  const length = Math.min(Math.max(reach.length(), Math.abs(first - second) + 0.01), limit)
  reach.normalize()
  end.copy(start).addScaledVector(reach, length)
  bow.copy(pole).addScaledVector(reach, -pole.dot(reach)).normalize()
  hinge.crossVectors(reach, bow).multiplyScalar(hingeSign)

  const along = (first * first - second * second + length * length) / (2 * length)
  const aside = Math.sqrt(Math.max(first * first - along * along, 0))
  upper.position.copy(start)
  lower.position.copy(start).addScaledVector(reach, along).addScaledVector(bow, aside)
  bow.subVectors(lower.position, start).normalize()
  aim(upper, bow, hinge)
  bow.subVectors(end, lower.position).normalize()
  aim(lower, bow, hinge)
}

const outward = new Vector3()
const knuckle = new Vector3()

/** Memutar telapak menurut arah jari dan arah telapaknya. side: 1 untuk tangan di sisi +x. */
export function orientHand(hand: Bone, fingers: Vector3, palm: Vector3, side: number) {
  down.copy(fingers).normalize().negate()
  outward.copy(palm).addScaledVector(down, -palm.dot(down)).normalize().multiplyScalar(-side)
  knuckle.crossVectors(outward, down)
  hand.quaternion.setFromRotationMatrix(basis.makeBasis(outward, down, knuckle))
}

/** Gelombang pelan yang tidak terasa berulang, antara kira-kira -1 dan 1. */
export const drift = (time: number, seed: number) =>
  Math.sin(time * 0.61 + seed * 3.1) * 0.55 + Math.sin(time * 0.97 + seed * 1.7) * 0.3 + Math.sin(time * 1.53 + seed * 5.3) * 0.15
