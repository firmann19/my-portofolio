import { Color, Euler, MathUtils, Vector3 } from 'three'
import { CONTACT_IDLE, type ContactCue } from '@/stores/contact-cue'
import { Follow } from '../shared/follow'
import { MARK_COUNTS, STAGES, STEP_STAGES, type Mark, type StageName, type Tone } from './shapes'

const { clamp, lerp } = MathUtils

/** Tempat karya di satu susunan. */
export interface CraftPlace {
  x: number
  y: number
  z: number
  /** Tinggi satu satuan bentuknya, dalam satuan dunia. */
  unit: number
  /** Ukurannya saat berada di tangan Arka. */
  handUnit: number
}

export type CraftPalette = Record<Tone, Color>

/** Tahap baru harus diminta selama ini dulu, jadi yang hanya terlewati saat menggulir cepat diabaikan. */
const STEADY_TIME = 0.14
/** Lama terpendek satu tahap terlihat sebelum berganti lagi. */
const DWELL_TIME = 0.55
const GATHER_DWELL = 0.8
/** Panel skill berkumpul di balik Arka dulu, baru karyanya keluar dari tangannya. */
const ENTER_DELAY = 0.15
/** Karya menunggu shadernya siap sebelum muncul, tetapi tidak lebih lama dari ini. */
const PREPARE_LIMIT = 1.5
const MARK_GAP = 0.016
const MARK_SPEED = 9
const POSE_SPEED = 5.5
/** Lempengnya baru direnggangkan setelah cukup rebah, dan dirapatkan sebelum tegak lagi. */
const GAP_SPEED = 6.5
const RIPPLE_TIME = 1.1
const RIPPLE_SPEED = 1.9
const SWEEP_TIME = 0.95
const DIM_TIME = 1.1
const PULSE_TIME = 1.6
/** Batas putaran saat karya diputar dengan pointer. */
const TURN_LIMIT = { yaw: 1.05, pitch: 0.6 }

/** Nilai berpegas: boleh sedikit melewati tujuannya. */
class Spring {
  value = 0
  speed = 0

  step(goal: number, stiffness: number, damping: number, delta: number) {
    const steps = Math.max(1, Math.ceil(delta / 0.006))
    const time = delta / steps
    for (let i = 0; i < steps; i++) {
      this.speed += ((goal - this.value) * stiffness - this.speed * damping) * time
      this.value += this.speed * time
    }
  }

  snap(value: number) {
    this.value = value
    this.speed = 0
  }
}

class Track {
  readonly x = new Follow()
  readonly y = new Follow()
  readonly w = new Follow()
  readonly h = new Follow()
  readonly r = new Follow()
  readonly turn = new Follow()
  readonly alpha = new Follow()
  readonly glow = new Follow()
  readonly line = new Follow()
  readonly fill = new Follow()
  readonly color = new Color()
  /** Tujuannya sekarang, dan tujuan berikutnya yang menunggu giliran. */
  mark: Mark | null = null
  next: Mark | null = null
  wait = 0
  started = false
}

/** Pesan yang tumbuh menjadi halaman jadi. Tidak bergantung pada React; hasilnya dibaca view.tsx tiap frame. */
export class Craft {
  readonly tracks = MARK_COUNTS.map((count) => Array.from({ length: count }, () => new Track()))
  readonly position = new Vector3()
  readonly rotation = new Euler()
  /** Titik di bawah pointer pada lempengnya, dan di z kuat cahayanya. */
  readonly spot = new Vector3()
  readonly width = new Follow(STAGES.message.width)
  readonly height = new Follow(STAGES.message.height)
  readonly gap = new Follow()
  readonly tint = new Follow()
  readonly halo = new Follow()
  readonly run = new Follow()
  readonly push = new Spring()

  private place: CraftPlace | null = null
  private wanted = false
  private enterWait = 0
  private unprepared = PREPARE_LIMIT
  private cue: ContactCue = CONTACT_IDLE
  private stage: StageName = 'message'
  private pending: StageName = 'message'
  private pendingFor = 0
  private stageAge = Infinity
  private palette: CraftPalette | null = null

  private time = 0
  private sweepAge = Infinity
  private dimAge = Infinity
  private pulseAge = Infinity
  private rippleAge = Infinity
  private readonly rippleFrom = { x: 0, y: 0 }
  private attention = 0

  private readonly presence = new Follow()
  private readonly grip = new Follow()
  private readonly homeX = new Follow()
  private readonly homeY = new Follow()
  private readonly unit = new Follow(1)
  private readonly tilt = new Follow(STAGES.message.tilt)
  private readonly yaw = new Follow(STAGES.message.yaw)
  private readonly roll = new Follow(STAGES.message.roll)
  private readonly scale = new Follow(1)
  /** Putaran karena pointer atau sentakan kecil, ditambahkan ke sikap tahapnya. */
  private readonly swingYaw = new Spring()
  private readonly swingPitch = new Spring()
  private readonly lean = { x: new Follow(), y: new Follow() }
  private readonly pointer = { x: 0, y: 0 }
  private readonly hover = { on: false, x: 0, y: 0 }
  private readonly drag = { on: false, yaw: 0, pitch: 0 }
  private side = 1

  /** null: karya kembali ke tangan Arka lalu menghilang. */
  setPlace(place: CraftPlace | null) {
    const entering = place !== null && !this.wanted
    this.wanted = place !== null
    if (!place) {
      this.release()
      return
    }
    if (entering) {
      this.enterWait = this.presence.value > 0.05 ? 0 : ENTER_DELAY
      this.stageAge = Infinity
      this.attention = 2.8
      if (this.presence.value < 0.05) {
        this.homeX.snap(place.x)
        this.homeY.snap(place.y)
        this.unit.snap(place.unit)
        this.stage = this.pending = this.goalStage()
        this.applyStage(true)
      }
    }
    this.place = place
  }

  /** Shadernya sudah siap, jadi boleh muncul tanpa menahan halaman. */
  markPrepared = () => {
    this.unprepared = 0
  }

  setPalette(palette: CraftPalette) {
    const first = this.palette === null
    this.palette = palette
    if (first) this.applyStage(true)
  }

  /** Mengembalikan kejadian yang juga ditanggapi Arka. */
  setCue(cue: ContactCue) {
    const before = this.cue
    if (cue === before) return
    this.cue = cue
    if (!this.wanted) return
    if (cue.phase !== before.phase) {
      if (cue.phase === 'error') this.dimAge = 0
      if (cue.phase === 'sent') this.pulseAge = 0
      this.attention = 3
    }
    if (cue.field !== before.field && cue.field !== null && cue.step === 0) {
      // Tiap isian yang disentuh menoleh ke sisi yang bergantian.
      this.side = -this.side
      this.swingYaw.speed += 1.5 * this.side
      this.swingPitch.speed -= 0.7
      this.sweepAge = 0
      this.attention = 2.6
    }
    if (cue.filled > before.filled) {
      this.attention = Math.max(this.attention, 1.6)
      this.push.speed += 0.5
      if (cue.filled >= 1) this.sweepAge = 0
    }
    if (cue.step !== before.step) this.attention = 2.6
  }

  /** `x` dan `y`: letak pointer di layar, -1 sampai 1. */
  pointTo(x: number, y: number) {
    this.pointer.x = x
    this.pointer.y = y
  }

  /** Pointer di atas karya; `x` dan `y` di bidang lempeng depannya. */
  hoverAt(x: number, y: number) {
    if (!this.hover.on && this.sweepAge > SWEEP_TIME) this.sweepAge = 0
    this.hover.on = true
    this.hover.x = x
    this.hover.y = y
  }

  leave() {
    this.hover.on = false
  }

  press() {
    this.drag.on = true
    this.drag.yaw = this.drag.pitch = 0
  }

  turnBy(yaw: number, pitch: number) {
    this.drag.yaw = clamp(yaw, -TURN_LIMIT.yaw, TURN_LIMIT.yaw)
    this.drag.pitch = clamp(pitch, -TURN_LIMIT.pitch, TURN_LIMIT.pitch)
  }

  release() {
    this.drag.on = false
    this.drag.yaw = this.drag.pitch = 0
  }

  /** Ketukan: isinya terangkat bergelombang dari titik yang disentuh. */
  tap(x: number, y: number) {
    this.rippleFrom.x = x
    this.rippleFrom.y = y
    this.rippleAge = 0
    this.sweepAge = 0
    this.attention = 1.8
  }

  get visible() {
    return this.presence.value > 0.01
  }

  /** Ukuran satu satuan bentuk di dunia. */
  readScale() {
    const hand = this.place?.handUnit ?? 0
    const carried = this.carried
    return lerp(this.unit.value * this.scale.value, hand, carried) * this.presence.value
  }

  readSweep() {
    const progress = this.sweepAge / SWEEP_TIME
    return progress >= 1 ? -3 : lerp(-1.5, 1.5, progress * progress * (3 - 2 * progress))
  }

  get runAt() {
    return (this.time * 0.42) % 1
  }

  get dim() {
    return this.dimAge < DIM_TIME ? Math.sin((Math.PI * this.dimAge) / DIM_TIME) ** 2 : 0
  }

  /** Cahaya sekali saat pesannya diterima. */
  get pulse() {
    return this.pulseAge < PULSE_TIME ? Math.sin(Math.PI * Math.sqrt(this.pulseAge / PULSE_TIME)) ** 2 : 0
  }

  /** Tinggi satu tanda di atas kacanya, saat gelombang ketukan lewat. */
  readLift(x: number, y: number) {
    if (this.rippleAge > RIPPLE_TIME) return 0
    const late = this.rippleAge - Math.hypot(x - this.rippleFrom.x, y - this.rippleFrom.y) / RIPPLE_SPEED
    return late > 0 ? Math.max(Math.sin(late * 9) * Math.exp(-late * 5), 0) * 0.13 : 0
  }

  /** Arka memandang karya saat ada yang berubah, saat dikirim, dan saat disentuh pengunjung. */
  readFocus(target: Vector3) {
    const busy = this.attention > 0 || this.hover.on || this.drag.on || this.stage === 'gather'
    if (!this.wanted || !busy || this.presence.value < 0.3) return false
    target.copy(this.position)
    return true
  }

  /** `palm`: letak telapak Arka di dunia pada frame ini. */
  advance(delta: number, palm: Vector3) {
    const time = Math.min(delta, 0.1)
    this.time += time
    this.sweepAge += time
    this.dimAge += time
    this.pulseAge += time
    this.rippleAge += time
    this.stageAge += time
    this.attention = Math.max(this.attention - time, 0)
    if (this.wanted) this.unprepared -= time
    if (this.unprepared <= 0) this.enterWait -= time
    if (!this.wanted && !this.visible) return
    this.chooseStage(time)
    this.move(time, palm)
    this.moveMarks(time)
  }

  /** Langsung ke keadaan akhir, tanpa gerakan. */
  settle(palm: Vector3) {
    this.sweepAge = this.dimAge = this.pulseAge = this.rippleAge = Infinity
    this.attention = 0
    this.hover.on = false
    this.release()
    this.stage = this.pending = this.goalStage()
    this.applyStage(true)
    const { place } = this
    this.presence.snap(this.wanted ? 1 : 0)
    if (!place) return
    const stage = STAGES[this.stage]
    this.homeX.snap(place.x)
    this.homeY.snap(place.y)
    this.unit.snap(place.unit)
    this.grip.snap(this.stage === 'held' ? 1 : 0)
    this.width.snap(stage.width)
    this.height.snap(stage.height)
    this.scale.snap(stage.scale)
    this.tilt.snap(stage.tilt)
    this.yaw.snap(stage.yaw)
    this.roll.snap(stage.roll)
    this.gap.snap(stage.gap)
    this.tint.snap(stage.tint)
    this.halo.snap(stage.halo)
    this.run.snap(0)
    for (const spring of [this.push, this.swingPitch, this.swingYaw]) spring.snap(0)
    this.lean.x.snap(0)
    this.lean.y.snap(0)
    this.spot.set(0, 0, 0)
    this.writePose(palm, 0)
  }

  private get carried() {
    return Math.max(this.grip.value, 1 - this.presence.value)
  }

  private goalStage(): StageName {
    const { step, phase } = this.cue
    if (step > 0) return STEP_STAGES[Math.min(step, STEP_STAGES.length - 1)]
    return phase === 'sending' ? 'gather' : phase === 'sent' ? 'held' : 'message'
  }

  private chooseStage(delta: number) {
    const goal = this.goalStage()
    if (goal !== this.pending) {
      this.pending = goal
      this.pendingFor = 0
    }
    this.pendingFor += delta
    if (goal === this.stage) return
    const dwell = this.stage === 'gather' ? GATHER_DWELL : DWELL_TIME
    // Keadaan kirim berasal dari pengunjung, bukan dari gulir, jadi tidak perlu ditunggu tenang dulu.
    const steady = this.cue.step === 0 || this.pendingFor >= STEADY_TIME
    if (!steady || this.stageAge < dwell) return
    this.stage = goal
    this.stageAge = 0
    this.applyStage(false)
  }

  private applyStage(now: boolean) {
    const { marks } = STAGES[this.stage]
    this.tracks.forEach((tracks, plate) =>
      tracks.forEach((track, index) => {
        track.next = marks[plate][index] ?? null
        track.wait = now ? 0 : index * MARK_GAP
        if (now) this.snapMark(track)
      }),
    )
  }

  private fillOf(mark: Mark | null) {
    if (mark?.needs === undefined) return 0
    const { filled } = this.cue
    if (mark.needs === 'all') return filled >= 0.999 ? 1 : 0
    return clamp(filled * 3 - mark.needs, 0, 1)
  }

  private snapMark(track: Track) {
    const { next } = track
    track.mark = next
    track.alpha.snap(next ? next.alpha ?? 1 : 0)
    track.fill.snap(this.fillOf(next))
    if (!next) return
    track.started = true
    track.x.snap(next.x)
    track.y.snap(next.y)
    track.w.snap(next.w)
    track.h.snap(next.h)
    track.r.snap(next.r ?? next.h / 2)
    track.turn.snap(next.turn ?? 0)
    track.glow.snap(next.glow ?? 0)
    track.line.snap(next.line ?? 0)
    if (this.palette) track.color.copy(this.palette[next.tone])
  }

  private moveMarks(delta: number) {
    const blend = 1 - Math.exp(-7 * delta)
    for (const tracks of this.tracks) {
      for (const track of tracks) {
        track.wait -= delta
        if (track.wait <= 0 && track.next !== track.mark) {
          // Tanda yang baru dipakai muncul di tempatnya, bukan terbang dari tempat terakhirnya.
          if (track.next && (!track.started || track.alpha.value < 0.03)) {
            const { next } = track
            this.snapMark(track)
            track.alpha.snap(0)
            track.w.snap(next.w * 0.55)
          }
          track.mark = track.next
        }
        const { mark } = track
        track.alpha.step(mark ? mark.alpha ?? 1 : 0, mark ? MARK_SPEED : 13, delta)
        track.fill.step(this.fillOf(mark), 6, delta)
        if (!mark) continue
        track.x.step(mark.x, MARK_SPEED, delta)
        track.y.step(mark.y, MARK_SPEED, delta)
        track.w.step(mark.w, MARK_SPEED, delta)
        track.h.step(mark.h, MARK_SPEED, delta)
        track.r.step(mark.r ?? mark.h / 2, MARK_SPEED, delta)
        track.turn.step(mark.turn ?? 0, MARK_SPEED, delta)
        track.glow.step(mark.glow ?? 0, MARK_SPEED, delta)
        track.line.step(mark.line ?? 0, MARK_SPEED, delta)
        if (this.palette) track.color.lerp(this.palette[mark.tone], blend)
      }
    }
  }

  private move(delta: number, palm: Vector3) {
    const { place, drag, hover, pointer, lean, spot } = this
    const stage = STAGES[this.stage]
    const shown = this.wanted && this.enterWait <= 0
    this.presence.step(shown ? 1 : 0, shown ? 6.5 : 12, delta)
    this.grip.step(this.stage === 'held' ? 1 : 0, 4.2, delta)
    if (place) {
      this.homeX.step(place.x, POSE_SPEED, delta)
      this.homeY.step(place.y, POSE_SPEED, delta)
      this.unit.step(place.unit, POSE_SPEED, delta)
    }
    this.width.step(stage.width, 8, delta)
    this.height.step(stage.height, 8, delta)
    this.scale.step(stage.scale, POSE_SPEED, delta)
    this.tilt.step(stage.tilt, POSE_SPEED, delta)
    this.yaw.step(stage.yaw, POSE_SPEED, delta)
    this.roll.step(stage.roll, POSE_SPEED, delta)
    this.gap.step(stage.gap, stage.gap > 0 ? (this.stageAge > 0.2 ? GAP_SPEED : 0.01) : 10, delta)
    this.tint.step(stage.tint, 6, delta)
    this.halo.step(stage.halo + (hover.on ? 0.12 : 0), 4, delta)
    this.run.step(stage.run, 4, delta)

    lean.x.step(pointer.x, 4, delta)
    lean.y.step(pointer.y, 4, delta)
    // Sisi yang disentuh pointer sedikit terdorong ke belakang.
    const nudgeYaw = drag.on ? drag.yaw : hover.on ? hover.x * 0.2 : 0
    const nudgePitch = drag.on ? drag.pitch : hover.on ? -hover.y * 0.16 : 0
    const [stiffness, damping] = drag.on ? [260, 26] : [70, 9]
    this.swingYaw.step(nudgeYaw, stiffness, damping, delta)
    this.swingPitch.step(nudgePitch, stiffness, damping, delta)
    this.push.step(drag.on ? -0.07 : hover.on ? 0.06 : 0, 320, 17, delta)

    const near = 1 - Math.exp(-14 * delta)
    if (hover.on) {
      spot.x += (hover.x - spot.x) * (spot.z < 0.05 ? 1 : near)
      spot.y += (hover.y - spot.y) * (spot.z < 0.05 ? 1 : near)
    }
    spot.z = MathUtils.damp(spot.z, hover.on ? 1 : 0, 8, delta)
    this.writePose(palm, 1)
  }

  private writePose(palm: Vector3, alive: number) {
    const { place, position, time } = this
    const carried = this.carried
    const hand = place?.handUnit ?? 0
    const calm = this.stage === 'gather' ? 1.7 : 1
    const bob = Math.sin(time * 1.15) * 0.014 * calm * alive
    const sway = Math.sin(time * 0.62) * 0.035 * calm * alive
    const unit = this.unit.value
    // Di tangan, tepi bawahnya melayang sedikit di atas telapak dan sisinya tidak menyentuh helm Arka.
    const palmY = palm.y + (this.height.value / 2 + 0.16) * hand
    const arc = Math.sin(Math.PI * carried)
    position.set(
      lerp(this.homeX.value, palm.x - 0.17 * hand, carried) - arc * 0.1 * unit,
      lerp(this.homeY.value + bob * unit, palmY + bob * 0.6 * hand, carried),
      lerp(place?.z ?? 0, palm.z + 0.04, carried) + arc * 0.2 + this.push.value * unit,
    )
    const free = 1 - carried * 0.5
    this.rotation.set(
      this.tilt.value + (this.swingPitch.value - this.lean.y.value * 0.07 * free) + sway * 0.4,
      this.yaw.value + (this.swingYaw.value + this.lean.x.value * 0.12 * free) + sway,
      this.roll.value + arc * 0.12,
    )
  }
}
