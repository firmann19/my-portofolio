import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { SectionId } from '@/data/portfolio'
import { Follow } from '../../shared/follow'
import { EyeStrokes, type EyeShape } from '../model/eyes'
import type { EyeLook } from '../model/material'
import { ANKLE_Y, CHEST_Y, ELBOW_Y, HIP_X, HIP_Y, HIPS_Y, KNEE_Y, SHOULDER, WRIST_Y, type Rig, type Side } from '../model/skeleton'
import type { FigureReactionKind, VanishState } from '../types'
import { bendLimb, drift, FollowVector, orientHand, Sway, Swing } from './motion-math'
import { HABITS, STANCES, type ArmStance, type FloatHold, type FloatStance, type Habit } from './stances'

const { clamp, lerp, smoothstep } = MathUtils

const ARM = [SHOULDER.y - ELBOW_Y, ELBOW_Y - WRIST_Y] as const
const LEG = [HIP_Y - KNEE_Y, KNEE_Y - ANKLE_Y] as const

/** Sedikit lebih lambat dan ringan daripada di bumi, tetapi kakinya tetap menapak. */
const BODY_SPEED = 3.6
const ARM_SPEED = 4.5
const HEAD_SPEED = 6.5
const EYE_SPEED = 16
const STEP_TIME = 0.6
/** Laju napas, dalam radian per detik. */
const BREATH = 1.2

const NOD = { start: 0.3, time: 0.85, depth: 0.2 }
const POKE_TIME = 1.7
const PICK_TIME = 1.5
/** Anggukan untuk pesan terkirim menunggu sampai pesannya tiba di tangan. */
const RECEIPT_DELAY = 0.75
/** Kepala menoleh lebih dulu, lalu tangan terbuka dan turun lagi. */
const PRESENT = { start: 0.25, end: 1.5 }
/** Tiga sentuhan dalam waktu ini membuat Arka terurai. */
const TRIPLE_TIME = 1.5
const PRELUDE_TIME = 0.6

export interface PanelState {
  /** 0: tertutup. 1: terbuka. */
  open: number
  readonly at: Vector3
  yaw: number
}

export interface MotionInput {
  section: SectionId
  eyes: EyeShape
  vanish: Readonly<VanishState>
  /** Titik-titik berikut dalam ruang Arka. */
  focus: Vector3 | null
  pointer: Vector3 | null
  visitor: Vector3
  /** Tepi jendela yang digenggam selama melayang. null: lepas. Kosong: tempat yang disebut sikapnya. */
  grip?: Vector3 | null
  /** Jendelanya dipegang dari samping atau dari atas. Kosong: dari samping. */
  floatHold?: FloatHold
}

interface ArmTrack {
  side: Side
  wrist: FollowVector
  elbow: FollowVector
  fingers: FollowVector
  palm: FollowVector
  curl: Follow
  index: Follow
  spread: Follow
}

interface FootTrack {
  side: Side
  x: number
  z: number
  yaw: number
  fromX: number
  fromZ: number
  fromYaw: number
  /** 0 sampai 1 selama melangkah; 1 berarti menapak. */
  progress: number
}

const SIDES: Side[] = [-1, 1]
const point = new Vector3()
const socket = new Vector3()
const pole = new Vector3()
const fingers = new Vector3()
const palm = new Vector3()
const turned = new Quaternion()
const chestSpace = new Matrix4()
const UP_Z = new Vector3(0, 0, 1)

/** Lama tangannya meraih dan melepas jendela. */
const HOLD_TIME = 0.45
const RELEASE_TIME = 0.28
const TIE_TIME = 0.6
/** Jendela harus sedekat ini, dalam satuan Arka, sebelum diraih. */
const REACH = 0.3
/** Dorongan jendela saat proyek berganti: menjauh dan berputar, per detik, dengan batas terjauhnya. */
const PUSH = { out: { speed: 0.62, limit: 0.13 }, spin: { speed: 0.42, limit: 0.08 } }

/**
 * Seluruh gerak Arka: tenang, sedikit, dan selalu mengejar tujuan yang bisa berganti kapan saja.
 * Tidak bergantung pada React; hasilnya ditulis ke rangka, `look`, `eyes`, dan `panel`.
 */
export class FigureMotion {
  readonly look: EyeLook = { x: 0, y: 0, open: 1, wide: 1, glow: 1 }
  readonly eyes = new EyeStrokes()
  readonly panel: PanelState = { open: 0, at: new Vector3(), yaw: 0 }

  private readonly rig: Rig
  private readonly arms: ArmTrack[]
  private readonly feet: FootTrack[]
  private readonly body = {
    turn: new Follow(),
    lean: new Follow(),
    hipRoll: new Follow(),
    chestYaw: new Follow(),
    chestPitch: new Follow(),
    chestRoll: new Follow(),
    headYaw: new Follow(),
    headPitch: new Follow(),
    headRoll: new Follow(),
  }
  private readonly sight = { x: new Follow(), y: new Follow(), open: new Follow(1), wide: new Follow(1), glow: new Follow(1) }
  private readonly panelOpen = new Follow()
  private readonly swings = [new Swing(), new Swing()]
  /** 0: menapak. 1: melayang. */
  private readonly weightless = new Follow()
  private floating: FloatStance = STANCES.projects.float!.side
  private readonly away = new Sway()
  private readonly spin = new Sway()
  /** 0 sampai 1: seberapa jauh tangannya sudah menggenggam jendela. Tepat 1 selama berpegangan. */
  hold = 0
  /** Talinya menyusul: baru meluncur ke jendela setelah tangannya memegang. */
  tied = 0

  /** Waktu geraknya sendiri; berhenti saat pengunjung meminta gerak dikurangi. */
  clock = 0
  private section: SectionId | null = null
  private snapping = true
  private still = false
  private habit: Habit | null = null
  private habitAt = 6
  private habitIndex = 0
  private blinkAt = 3
  private pokedAt = -10
  private pickedAt = -10
  private heldAt = -10
  private presentFrom = -10
  private presentUntil = -10
  private receiptAt: number | null = null
  private pokes: number[] = []
  private preludeAt: number | null = null
  private asked = false
  /** Sikap terjauhnya setelah didorong, untuk mengukur lebarnya. */
  private pushed = false

  constructor(rig: Rig) {
    this.rig = rig
    this.arms = SIDES.map((side) => ({
      side,
      wrist: new FollowVector(),
      elbow: new FollowVector(),
      fingers: new FollowVector(),
      palm: new FollowVector(),
      curl: new Follow(),
      index: new Follow(),
      spread: new Follow(),
    }))
    this.feet = SIDES.map((side) => ({ side, x: 0, z: 0, yaw: 0, fromX: 0, fromZ: 0, fromYaw: 0, progress: 1 }))
  }

  react(kind: FigureReactionKind) {
    if (this.preludeAt !== null) return
    if (kind === 'poke') {
      this.pokes = [...this.pokes.filter((time) => this.clock - time < TRIPLE_TIME), this.clock]
      if (this.pokes.length >= 3) {
        this.pokes = []
        this.preludeAt = this.clock
        this.asked = false
        return
      }
      // Sentuhan beruntun tidak mengulang anggukan yang sedang berjalan.
      if (this.clock - this.pokedAt > NOD.start + NOD.time) this.pokedAt = this.clock
      this.habit = null
    } else if (kind === 'pick') {
      this.pickedAt = this.clock
      this.habit = null
    } else if (kind === 'present' && this.section !== null && STANCES[this.section].float) {
      this.away.kick(PUSH.out.speed, PUSH.out.limit)
      this.spin.kick(PUSH.spin.speed, PUSH.spin.limit)
    } else if (kind === 'present') {
      // Pergantian beruntun menahan tangan yang sudah terbuka, bukan mengulang gerakannya.
      if (this.clock > this.presentUntil) this.presentFrom = this.clock + PRESENT.start
      this.presentUntil = this.clock + PRESENT.end
      this.habit = null
    } else if (kind === 'nod') this.receiptAt = this.clock + RECEIPT_DELAY
    else this.heldAt = this.clock
  }

  /** Seberapa jauh badannya sedang terayun dari jendela. */
  get pull() {
    return this.away.value + this.spin.value
  }

  /** Satu sikap yang utuh tanpa peralihan: sikap diam, atau salah satu gerakannya untuk mengukur lebarnya. */
  settle(input: MotionInput, pose: Habit | 'present' | null = null) {
    this.still = true
    this.snapping = true
    this.clock = 0
    this.habit = pose === 'present' ? null : pose
    this.pushed = pose === 'present'
    this.presentFrom = pose === 'present' ? -1 : -10
    this.presentUntil = pose === 'present' ? 1 : -10
    this.preludeAt = null
    this.section = input.section
    this.apply(input, 0)
    this.habit = null
    this.still = false
  }

  /** Mengembalikan true sekali, saat gerakan pembuka selesai dan Arka siap terurai. */
  step(input: MotionInput, delta: number) {
    const { vanish, section } = input
    const time = Math.min(delta, 0.1)
    this.clock += time
    if (section !== this.section) {
      this.section = section
      this.habit = null
      this.habitAt = this.clock + 5
      this.habitIndex = 0
    }
    if (vanish.amount >= 1) {
      // Tidak terlihat: langsung berada di sikap tujuannya.
      this.snapping = true
      this.habit = null
      this.preludeAt = null
      this.pokes = []
      this.pokedAt = this.pickedAt = this.heldAt = this.presentFrom = this.presentUntil = -10
      this.habitAt = this.clock + 5
    }
    if (this.receiptAt !== null && this.clock > this.receiptAt) {
      this.receiptAt = null
      this.pokedAt = this.clock
    }
    const ready = this.runPrelude(vanish)
    this.runHabits(input)
    this.apply(input, time)
    return ready
  }

  private runPrelude({ phase }: Readonly<VanishState>) {
    if (this.preludeAt === null) return false
    const age = this.clock - this.preludeAt
    if (age >= PRELUDE_TIME && !this.asked) {
      this.asked = true
      return true
    }
    // Adegan boleh menolak; Arka lalu kembali ke sikap biasa.
    if (age > PRELUDE_TIME + 0.5 && phase === 'here') this.preludeAt = null
    return false
  }

  private runHabits({ section, focus, vanish }: MotionInput) {
    const busy = focus || this.preludeAt !== null || vanish.phase !== 'here' || this.clock - this.pokedAt < POKE_TIME
    if (busy) {
      this.habit = null
      this.habitAt = Math.max(this.habitAt, this.clock + 3)
    } else if (this.habit) {
      if (this.clock > this.habitAt + this.habit.duration) {
        this.habit = null
        this.habitAt = this.clock + 6 + 5 * (0.5 + 0.5 * drift(this.clock * 7, 2))
      }
    } else if (this.clock > this.habitAt) {
      const list = HABITS[section]
      this.habit = list[this.habitIndex++ % list.length]
    }
  }

  private to(track: Follow, goal: number, speed: number, delta: number) {
    if (!this.snapping) return track.step(goal, speed, delta)
    track.snap(goal)
    return goal
  }

  private toVector(track: FollowVector, goal: Vector3, speed: number, delta: number) {
    if (!this.snapping) return track.step(goal, speed, delta, goal)
    track.snap(goal)
    return goal
  }

  private apply(input: MotionInput, delta: number) {
    const drifting = this.still ? 0 : 1
    this.moveRoot(input, delta, drifting)
    this.moveBody(input, delta, drifting)
    this.moveHead(input, delta, drifting)
    this.movePanel(input, delta)
    this.moveFeet(input, delta)
    this.rig.hips.updateMatrixWorld()
    this.moveArms(input, delta, drifting)
    this.moveGear(delta)
    this.snapping = false
  }

  /** Melayang: seluruh badan miring dan berayun di sekitar tangannya, sedangkan tangannya diam di tepi jendela. */
  private moveRoot({ section, pointer, grip, floatHold = 'side' }: MotionInput, delta: number, drifting: number) {
    const { rig, clock, away, spin } = this
    const { root } = rig
    const float = STANCES[section].float?.[floatHold]
    // Selama turun ke lantai, sikap melayang terakhirnya tetap dipakai.
    if (float) this.floating = float
    const share = this.to(this.weightless, float ? 1 : 0, 3.4, delta)
    if (this.snapping) {
      this.hold = this.tied = float ? 1 : 0
      const pushed = this.pushed ? 1 : 0
      away.snap(pushed * PUSH.out.limit)
      spin.snap(pushed * PUSH.spin.limit)
    } else {
      const near = float && share > 0.6 && grip !== null && (!grip || Math.hypot(grip.x - float.grip[0], grip.y - float.grip[1]) < REACH)
      this.hold = clamp(this.hold + (near ? delta / HOLD_TIME : -delta / RELEASE_TIME), 0, 1)
      this.tied = clamp(this.tied + (this.hold > 0.5 ? delta : -delta * 2) / TIE_TIME, 0, 1)
      const aside = pointer ? clamp(pointer.x * 0.1, -1, 1) : 0
      away.step(drift(clock * 0.55, 2) * 0.014 * drifting, delta)
      spin.step((drift(clock * 0.5, 5) * 0.022 + aside * 0.02) * drifting, delta)
    }
    if (share < 0.0005) {
      root.position.setScalar(0)
      root.rotation.set(0, 0, 0)
      return
    }
    const { tilt, grip: pivot } = this.floating
    const angle = spin.value * share
    point.set(...pivot)
    root.position.copy(point).negate().applyAxisAngle(UP_Z, angle).add(point)
    root.position.x += away.value * share
    root.position.y -= away.value * 0.25 * share
    root.rotation.set(0, 0, tilt * share + angle)
  }

  private moveBody({ section }: MotionInput, delta: number, drifting: number) {
    const { rig, body, clock } = this
    const goal = STANCES[section].body
    const turn = this.to(body.turn, goal.turn, BODY_SPEED, delta)
    const lean = this.to(body.lean, goal.lean, BODY_SPEED, delta) + drift(clock * 0.8, 1) * 0.009 * drifting
    const roll = this.to(body.hipRoll, goal.hipRoll, BODY_SPEED, delta) + drift(clock * 0.8, 1) * 0.006 * drifting
    const breath = Math.sin(clock * BREATH) * drifting
    const drop = 0.014 + Math.abs(lean) * 0.12 - breath * 0.003
    rig.hips.position.set(lean, HIPS_Y - drop, drift(clock * 0.7, 4) * 0.004 * drifting)
    rig.hips.rotation.set(0, turn, roll)
    // Tulang belakang meluruskan kemiringan panggul supaya bahu tetap tenang.
    rig.spine.rotation.set(0, 0, -roll * 0.8)
    const attention = clamp(body.headYaw.value, -0.6, 0.6) * 0.14
    rig.chest.rotation.set(
      this.to(body.chestPitch, goal.chestPitch, BODY_SPEED, delta) - breath * 0.007,
      this.to(body.chestYaw, goal.chestYaw, BODY_SPEED, delta) + attention,
      this.to(body.chestRoll, goal.chestRoll, BODY_SPEED, delta),
    )
    rig.chest.position.y = CHEST_Y - rig.spine.position.y - HIPS_Y + breath * 0.0022
  }

  /** Titik yang dilihat, sebagai putaran datar dan tunduk dalam ruang Arka. */
  private readonly gaze = { yaw: 0, pitch: 0 }

  private lookAt(target: Vector3, depth: number) {
    const x = target.x
    const y = target.y - 1.4
    const z = Math.max(target.z, 0) + depth
    this.gaze.yaw = Math.atan2(x, z)
    this.gaze.pitch = Math.atan2(-y, Math.hypot(x, z))
  }

  private readGaze({ focus, pointer, visitor, vanish }: MotionInput) {
    const { gaze, clock } = this
    const attentive = this.preludeAt !== null || vanish.phase !== 'here' || clock - this.pokedAt < POKE_TIME
    if (attentive) this.lookAt(visitor, 0)
    else if (focus) this.lookAt(focus, 1.1)
    else if (this.habit?.gaze) [gaze.yaw, gaze.pitch] = this.habit.gaze
    else if (pointer) this.lookAt(pointer, 2.6)
    else this.lookAt(visitor, 0)
  }

  private moveHead(input: MotionInput, delta: number, drifting: number) {
    const { rig, body, sight, look, gaze, clock } = this
    const goal = STANCES[input.section].body
    this.readGaze(input)
    const base = rig.hips.rotation.y + rig.chest.rotation.y
    const wander = drift(clock * 1.1, 6) * 0.02 * drifting
    const yawGoal = clamp((gaze.yaw - base) * 0.88, -0.95, 0.95) + wander
    let pitchGoal = clamp(gaze.pitch * 0.75, -0.3, 0.42) + goal.headPitch + drift(clock, 9) * 0.012 * drifting

    const sincePoke = clock - this.pokedAt
    if (sincePoke > NOD.start && sincePoke < NOD.start + NOD.time) {
      pitchGoal += NOD.depth * Math.sin((Math.PI * (sincePoke - NOD.start)) / NOD.time) ** 2
    }
    const prelude = this.preludeAt !== null
    if (prelude) pitchGoal = 0.3
    const yaw = this.to(body.headYaw, yawGoal, HEAD_SPEED, delta)
    const pitch = this.to(body.headPitch, pitchGoal, prelude || sincePoke < 1.4 ? 12 : HEAD_SPEED, delta)
    const roll = this.to(body.headRoll, goal.headRoll - yawGoal * 0.05, HEAD_SPEED, delta)
    rig.neck.rotation.set(pitch * 0.35, yaw * 0.35, roll * 0.4)
    rig.head.rotation.set(pitch * 0.65, yaw * 0.65, roll * 0.6)

    // Mata mendahului kepala, lalu kembali ke tengah saat kepala sudah menyusul.
    const ahead = gaze.yaw - base - yaw
    const { phase, amount } = input.vanish
    const drawn = clock - this.pickedAt < PICK_TIME || sincePoke < POKE_TIME
    let open = drawn ? 1.2 : 1
    let wide = drawn ? 1.08 : clock - this.heldAt < 0.8 ? 0.86 : 1
    let glow = drawn ? 1.25 : 1
    if (prelude || phase === 'leaving') {
      open = 0.1
      wide = 0.7
    }
    if (phase === 'returning') {
      open = amount < 0.3 ? 1.2 : 0
      glow = amount < 0.3 ? 1.25 : 0
    }
    if (drifting && phase === 'here' && !prelude) {
      if (clock > this.blinkAt + 0.16) this.blinkAt = clock + 5 + 3 * drift(clock * 5, 3)
      else if (clock > this.blinkAt) open = 0.08
    }
    look.x = this.to(sight.x, clamp(ahead * 0.07 + yaw * 0.012, -0.03, 0.03), EYE_SPEED, delta)
    look.y = this.to(sight.y, clamp(-(gaze.pitch - pitch) * 0.035, -0.02, 0.016), EYE_SPEED, delta)
    look.open = Math.max(this.to(sight.open, open, prelude ? 7 : EYE_SPEED * 2, delta), 0)
    look.wide = this.to(sight.wide, wide, 11, delta)
    look.glow = this.to(sight.glow, glow, EYE_SPEED, delta)
    this.eyes.step(input.eyes, delta, this.snapping)
  }

  /** Selang dan kantung tertinggal sedikit dari badan, lalu mengayun sampai tenang. */
  private moveGear(delta: number) {
    const { rig, swings } = this
    const { hips } = rig
    const aside = swings[0].step(hips.position.x * 1.6 - hips.rotation.z * 1.5, delta, this.snapping)
    const around = swings[1].step(hips.rotation.y + rig.chest.rotation.y, delta, this.snapping)
    for (const side of SIDES) {
      const { hose, gear } = rig.loose[side]
      gear.rotation.set(-around * side * 0.5, 0, aside * 0.9)
      hose.rotation.set(0, 0, aside * 0.6)
      hose.position.y = 0.42 - CHEST_Y + clamp(aside * side * 0.12, -0.012, 0.012)
      hose.position.z = clamp(around * side * 0.1, -0.02, 0.02)
    }
  }

  private movePanel({ vanish }: MotionInput, delta: number) {
    const { panel, panelOpen, clock } = this
    const goal = this.preludeAt === null && vanish.phase === 'here' ? this.habit?.panel : undefined
    panel.open = clamp(this.to(panelOpen, goal ? 1 : 0, goal ? 5 : 8, delta), 0, 1)
    if (!goal) return
    panel.at.set(...goal.at)
    panel.at.y += Math.sin(clock * 0.9) * 0.006
    panel.yaw = goal.yaw
  }

  private moveFeet({ section }: MotionInput, delta: number) {
    const { rig, feet } = this
    const stance = STANCES[section]
    const turn = stance.body.turn
    const share = this.weightless.value
    const loose = this.floating.feet
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    feet.forEach((foot, index) => {
      const [out, forward, turnOut] = stance.feet[index]
      const side = foot.side
      const goalX = out * side * cos + forward * sin
      const goalZ = forward * cos - out * side * sin
      const goalYaw = turn + turnOut * side
      const other = feet[1 - index]
      // Yang melayang tidak melangkah: kakinya langsung menuju tempat mendaratnya.
      if (this.snapping || share > 0.25) {
        foot.x = goalX
        foot.z = goalZ
        foot.yaw = goalYaw
        foot.progress = 1
      } else if (foot.progress >= 1) {
        const away = Math.hypot(goalX - foot.x, goalZ - foot.z) + Math.abs(goalYaw - foot.yaw) * 0.12
        // Kaki melangkah bergantian, tidak pernah berbarengan dan tidak pernah meluncur.
        if (away > 0.012 && other.progress >= 0.85) {
          foot.fromX = foot.x
          foot.fromZ = foot.z
          foot.fromYaw = foot.yaw
          foot.progress = 0
        }
      }
      let lift = 0
      if (foot.progress < 1) {
        foot.progress = Math.min(foot.progress + delta / STEP_TIME, 1)
        const t = smoothstep(foot.progress, 0, 1)
        foot.x = lerp(foot.fromX, goalX, t)
        foot.z = lerp(foot.fromZ, goalZ, t)
        foot.yaw = lerp(foot.fromYaw, goalYaw, t)
        lift = Math.sin(t * Math.PI) * 0.045
      }
      const leg = rig.legs[side]
      const { hips } = rig
      socket.set(HIP_X * side, HIP_Y - HIPS_Y, 0).applyEuler(hips.rotation).add(hips.position)
      point.set(foot.x, ANKLE_Y + lift, foot.z)
      const [[x, y, z], pitch, yaw] = loose[index]
      const sway = drift(this.clock * 0.6, 4 + side) * share
      fingers.set(x, y, z).applyAxisAngle(hips.up, hips.rotation.y)
      fingers.x += sway * 0.02 + this.spin.value * 0.5
      fingers.z += sway * 0.035
      point.lerp(fingers, share)
      const heading = lerp(foot.yaw, hips.rotation.y + yaw, share)
      pole.set(Math.sin(heading), 0, Math.cos(heading))
      bendLimb(leg, socket, point, pole, LEG, -1)
      leg.foot.position.copy(point)
      leg.foot.rotation.set(lift * 3.2 + pitch * share, heading, 0)
    })
  }

  /** Memindahkan `point`, `fingers`, dan `palm` ke genggamannya, dari ruang Arka ke ruang dada. */
  private reachGrip(held: number, grip: Vector3 | null | undefined) {
    const { root, hips, spine, chest } = this.rig
    const float = this.floating
    chestSpace.identity()
    for (const bone of [root, hips, spine, chest]) {
      bone.updateMatrix()
      chestSpace.multiply(bone.matrix)
    }
    chestSpace.invert()
    turned.setFromRotationMatrix(chestSpace)
    if (grip) socket.copy(grip)
    else socket.set(...float.grip)
    pole.set(...float.wrist)
    point.lerp(socket.add(pole).applyMatrix4(chestSpace), held)
    fingers.lerp(socket.set(...float.fingers).applyQuaternion(turned), held)
    palm.lerp(socket.set(...float.palm).applyQuaternion(turned), held)
    return float
  }

  private moveArms({ section, focus, grip }: MotionInput, delta: number, drifting: number) {
    const { rig, clock } = this
    const stance = STANCES[section]
    const picked = clock - this.pickedAt < PICK_TIME
    const presenting = clock > this.presentFrom && clock < this.presentUntil
    this.arms.forEach((track, index) => {
      const { side } = track
      const goal: ArmStance = (presenting && stance.present?.[index]) || (this.habit?.arms[index] ?? (index === 0 && stance.float ? this.floating.ready : stance.arms[index]))
      const bones = rig.arms[side]

      fingers.set(goal.fingers[0] * side, goal.fingers[1], goal.fingers[2])
      palm.set(goal.palm[0] * side, goal.palm[1], goal.palm[2])
      point.set(goal.wrist[0] * side, goal.wrist[1], goal.wrist[2])
      if (index === 0 && section === 'skills' && picked && focus) {
        // Tangan terbuka sedikit terangkat ke arah skill yang dipilih.
        const toward = clamp(focus.x, -1, 1)
        point.x += toward * 0.07
        point.y += 0.09
        fingers.x += toward * 0.5
      }
      const speed = ARM_SPEED
      this.toVector(track.wrist, point, speed, delta)
      this.toVector(track.fingers, fingers, speed, delta)
      this.toVector(track.palm, palm, speed, delta)
      let curl = this.to(track.curl, goal.curl, speed, delta)
      let pointing = this.to(track.index, goal.index ?? goal.curl, speed, delta)
      const spread = this.to(track.spread, goal.spread ?? 0.15, speed, delta)
      point.x += drift(clock * 0.9, 3 + side) * 0.005 * drifting
      point.y += (Math.sin(clock * BREATH - 0.5) * 0.003 + drift(clock * 0.8, 7 + side) * 0.004) * drifting
      this.keepClear(point)
      point.y -= CHEST_Y
      const held = index === 0 ? smoothstep(this.hold, 0, 1) : 0
      if (held > 0) {
        const { curl: closed } = this.reachGrip(held, grip)
        curl = lerp(curl, closed, held)
        pointing = lerp(pointing, closed, held)
      }

      // Bahu ikut naik dan maju saat tangan terangkat.
      const raise = smoothstep(point.y, -0.35, 0.4) * 0.12 + Math.sin(clock * BREATH) * 0.006 * drifting
      const forward = clamp(point.z, -0.3, 0.45) * 0.3
      bones.shoulder.rotation.set(0, -forward * side, raise * side)
      socket
        .set(SHOULDER.x * 0.7 * side, 0, 0)
        .applyEuler(bones.shoulder.rotation)
        .add(bones.shoulder.position)
      pole.set(goal.elbow[0] * side, goal.elbow[1], goal.elbow[2])
      this.toVector(track.elbow, pole, speed, delta)
      bendLimb(bones, socket, point, pole, ARM, 1)
      bones.hand.position.copy(point)
      orientHand(bones.hand, fingers, palm, side)

      bones.fingers.forEach(([base, tip], finger) => {
        if (finger === 4) {
          base.rotation.set(-0.25 * curl, 0, -side * (0.12 + curl * 0.55))
          tip.rotation.set(0, 0, -side * (0.12 + curl * 0.6))
          return
        }
        // Jari tidak seragam: kelingking selalu sedikit lebih menekuk.
        const bend = finger === 0 ? pointing : curl * (0.92 + finger * 0.07)
        const alive = drift(clock * 0.7 + finger * 0.35, 5 + side) * 0.03 * drifting
        base.rotation.set((1.4 - finger) * spread * -0.22, 0, -side * (bend * 1.25 + alive))
        tip.rotation.set(0, 0, -side * (bend * 1.5 + 0.05))
      })
    })
  }

  /** Pergelangan menyusuri badan, tidak menembusnya. */
  private keepClear(wrist: Vector3) {
    const wide = lerp(0.41, 0.5, smoothstep(wrist.y, 0.5, 0.8))
    const deep = 0.33
    const inside = Math.hypot(wrist.x / wide, wrist.z / deep)
    if (inside >= 1 || inside < 0.001) return
    wrist.x /= inside
    wrist.z /= inside
  }
}
