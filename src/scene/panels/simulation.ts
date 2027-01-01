import { MathUtils, Vector3 } from 'three'
import type { Composition, Home, ScrollKey } from '../layout/composition'
import { atDepth, CAMERA_DISTANCE } from '../shared/camera'
import { SkillStack } from '../skill-stack/skill-stack'

const STEP = 1 / 120
/** Setelah tab kembali aktif, simulasi lanjut tanpa melompat. */
const MAX_DELTA = 0.1
const UNLOCK_TIME = 0.22
/** Panel yang masih terlihat dilipat dulu di tempatnya, sebelum tumbuh lagi sebagai ubin di stack. */
const FOLD_TIME = 0.24
/** Panel yang meninggalkan stack bergegas, supaya tempatnya kosong sebelum isi halaman berikutnya lewat. */
const STACK_LEAVE_PACE = 0.7
/** Perpindahan antar section selesai dalam waktu di bawah satu detik. */
const MOVE_PACE = 0.75
/** Panel pembuka juga bergegas saat pergi dan saat kembali, supaya tidak tertinggal dari teks yang sedang lewat. */
const HERO_PACE = 0.6
/** Stack yang turun kembali ke bawah layar menutup di tempatnya, lalu panel pekerjaan muncul di barisnya. */
const SINK_TIME = 0.24
const SINK_REVEAL = 0.06
/** Area sentuh ubin diturunkan supaya tidak menutupi ubin di belakangnya. */
const TILE_HIT_DEPTH = 0.13
/** Jarak ke depan saat panel digenggam dan saat dipilih. */
const GRAB_DEPTH = 0.9
const ACTIVE_DEPTH = 0.42
const THROW_SPEED = 2
const MAX_THROW_SPEED = 9
/** Jeda antar panel yang berangkat, dan antar panel yang ditampilkan berurutan. */
const MOVE_GAP = 0.035
const SHOW_GAP = 0.09
/** Isi pekerjaan berganti seperti papan jadwal: tiap baris berputar, dari atas ke bawah. */
const FLIP_OUT = 0.15
const FLIP_IN = 0.26
const FLIP_GAP = 0.045
/** Panel yang dipakai isi lama dan isi baru cukup bergeser sebentar. */
const SLIDE_PACE = 0.55
/** Lama panel meluncur setelah dilepas, sebelum kembali ke rumahnya. */
const GLIDE_TIME = 0.65

/** move: section berganti. exchange: panelnya berganti di section yang sama. resize: cukup menyesuaikan tempat. */
type CompositionChange = 'move' | 'exchange' | 'resize'

const AXES = ['x', 'y', 'z'] as const

/** Perjalanan halus ke rumah. Pegas panel mengejar titik yang bergerak di jalur ini. */
interface Travel {
  delay: number
  elapsed: number
  duration: number
  from: Vector3
  fromRotation: Vector3
  /** Lengkungan ke depan, atau ke belakang Arka kalau harus menyeberang. */
  bend: number
}

/** Satu putaran di tempat: `out` sampai panelnya tinggal tepi, `in` dari tepi sampai menghadap depan. */
interface Flip {
  kind: 'in' | 'out'
  delay: number
  elapsed: number
  from: number
}

interface Body {
  home: Home
  position: Vector3
  velocity: Vector3
  rotation: Vector3
  spin: Vector3
  scale: number
  /** Keadaan satu langkah sebelumnya, untuk interpolasi saat digambar. */
  lastPosition: Vector3
  lastRotation: Vector3
  lastScale: number
  /** Pembeda irama mengapung antar panel. */
  phase: number
  travel: Travel | null
  flip: Flip | null
  /** Sisa waktu melipat sebelum menjadi ubin. */
  fold: number
  /** Sisa waktu ubin mengecil bersama deknya sebelum dilepas. */
  sink: number
  glide: number
  /** 1: melekat di stack sebagai ubin. 0: panel lepas. */
  lock: number
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/**
 * Simulasi pegas untuk panel skill. Tidak bergantung pada React, jadi bisa diuji sendiri.
 * Geraknya sengaja teredam: panel mengapung tipis di tempatnya, menyingkir pelan, dan selalu kembali.
 */
export class PanelSimulation {
  readonly stack = new SkillStack()
  private composition: Composition
  private readonly bodies: Body[]
  private leftover = 0
  private time = 0
  /**
   * Geseran tegak susunan ini karena halaman digulir. Letak panel disimpan tanpa geseran ini dan ditambahkan saat dibaca,
   * jadi pegasnya tidak pernah tertinggal dari teksnya.
   */
  private drift = 0
  private scroll: Readonly<Record<ScrollKey, number>> = { hero: 0, skills: 0, projects: 0 }

  private activeIndex = -1
  private pressedIndex = -1
  private hovering = false
  private grabbedIndex = -1
  private thrownIndex = -1
  private readonly grabOffset = { x: 0, y: 0 }

  /** Pointer dalam satuan dunia pada z = 0. */
  private readonly pointer = { present: false, x: 0, y: 0, fromX: 0, fromY: 0, velocityX: 0, velocityY: 0, age: 0 }

  private readonly goal = new Vector3()
  private readonly goalRotation = new Vector3()

  constructor(composition: Composition) {
    this.composition = composition
    const { figure, homes } = composition
    // Pembuka: panel muncul dari balik Arka, lalu menempati rumahnya satu per satu.
    this.bodies = homes.map((home, index) => {
      const position = new Vector3(figure.x, figure.y + 0.3 * figure.scale, figure.z - 0.7)
      return {
        home,
        position,
        velocity: new Vector3(),
        rotation: new Vector3(),
        spin: new Vector3(),
        scale: 0,
        lastPosition: position.clone(),
        lastRotation: new Vector3(),
        lastScale: 0,
        phase: index * 2.4,
        travel: null,
        flip: null,
        fold: 0,
        sink: 0,
        glide: 0,
        lock: 0,
      }
    })
    this.stack.setLayout(composition.stack)
    this.travelAll('move', [], 0.15)
  }

  /** Saat layar berubah ukuran, pegas cukup menggeser; selain itu panel berangkat satu per satu. */
  setComposition(composition: Composition, change: CompositionChange) {
    const leaving = this.composition.showcase
    const left = this.composition.panelScroll
    this.composition = composition
    this.bodies.forEach((body, index) => {
      body.home = composition.homes[index]
    })
    const drift = this.drift
    this.applyScroll()
    // Panelnya tetap di tempat yang sama di layar walaupun acuannya berganti.
    for (const { position, lastPosition } of this.bodies) {
      position.y += atDepth(drift - this.drift, position.z)
      lastPosition.y += atDepth(drift - this.drift, lastPosition.z)
    }
    this.stack.setLayout(composition.stack)
    if (change === 'resize') return
    this.thrownIndex = -1
    this.travelAll(change, leaving, 0, left === 'hero' || composition.panelScroll === 'hero' ? HERO_PACE : MOVE_PACE)
  }

  /** Dipanggil di awal tiap frame, sebelum advance() atau settle(). */
  setScroll({ hero, skills, projects }: Readonly<Record<ScrollKey, number>>) {
    this.scroll = { hero, skills, projects }
    this.applyScroll()
  }

  private applyScroll() {
    const { panelScroll, pixel } = this.composition
    // Positif berarti masih di bawah, sedangkan sumbu y dunia mengarah ke atas.
    this.drift = panelScroll ? -this.scroll[panelScroll] * pixel : 0
    this.stack.setShift(-this.scroll.skills * pixel)
  }

  setPointer(ndcX: number, ndcY: number) {
    const { view } = this.composition
    const { pointer } = this
    pointer.x = (ndcX * view.width) / 2
    pointer.y = (ndcY * view.height) / 2
    if (pointer.present) return
    pointer.present = true
    pointer.fromX = pointer.x
    pointer.fromY = pointer.y
    pointer.velocityX = 0
    pointer.velocityY = 0
  }

  clearPointer() {
    this.pointer.present = false
  }

  /** Kartu bisa pergi dari bawah pointer yang diam, dan dek bisa datang, misalnya saat halaman digulir. */
  hoverMayChange() {
    return this.pointer.present && (this.hovering || this.composition.stack !== null)
  }

  /** true selama ada panel di bawah mouse. Stack lalu diam, supaya ubinnya tidak bergeser. */
  setHovering(hovering: boolean) {
    this.hovering = hovering
  }

  setActive(index: number) {
    this.activeIndex = index
    this.stack.setActive(index)
  }

  press(index: number) {
    this.pressedIndex = index
    if (this.composition.stack) this.stack.press(index)
  }

  releasePress() {
    this.pressedIndex = -1
    this.stack.press(-1)
  }

  grab(index: number) {
    const body = this.bodies[index]
    const shrink = (CAMERA_DISTANCE - body.position.z) / CAMERA_DISTANCE
    this.grabbedIndex = index
    this.grabOffset.x = body.position.x - this.pointer.x * shrink
    this.grabOffset.y = body.position.y + atDepth(this.drift, body.position.z) - this.pointer.y * shrink
    this.thrownIndex = -1
    body.travel = null
    body.flip = null
    body.glide = 0
  }

  /** Lepaskan genggaman. Mengembalikan true kalau gerakannya cukup cepat untuk disebut lemparan. */
  release(): boolean {
    const index = this.grabbedIndex
    this.grabbedIndex = -1
    this.pressedIndex = -1
    if (index < 0) return false

    const body = this.bodies[index]
    const { pointer } = this
    // Pointer yang sudah diam sebelum dilepas tidak melempar.
    const fresh = pointer.age < 0.08 ? 0.6 : 0
    body.velocity.x = MathUtils.lerp(body.velocity.x, pointer.velocityX, fresh)
    body.velocity.y = MathUtils.lerp(body.velocity.y, pointer.velocityY, fresh)
    body.velocity.clampLength(0, MAX_THROW_SPEED)
    if (Math.hypot(body.velocity.x, body.velocity.y) <= THROW_SPEED) {
      this.startTravel(body, 0)
      return false
    }
    this.thrownIndex = index
    body.glide = GLIDE_TIME
    return true
  }

  /** Anggukan kecil sebagai tanda panel diketuk. */
  nudge(index: number) {
    if (this.composition.stack) {
      this.stack.tap(index)
      return
    }
    this.bodies[index].velocity.z += 0.9
    this.bodies[index].spin.x -= 0.5
  }

  get activeTile() {
    return this.activeIndex
  }

  isActive(index: number) {
    return index === this.activeIndex
  }

  isGrabbing() {
    return this.grabbedIndex >= 0
  }

  /** Panel yang patut dilihat Arka, atau -1. */
  getFocus() {
    if (this.grabbedIndex >= 0) return this.grabbedIndex
    return this.thrownIndex >= 0 ? this.thrownIndex : this.activeIndex
  }

  readFocus(target: Vector3) {
    const index = this.getFocus()
    if (index < 0 || this.bodies[index].home.parked) return false
    target.copy(this.bodies[index].position)
    target.y += atDepth(this.drift, target.z)
    return true
  }

  /** Tulis keadaan yang sudah diinterpolasi, dan kembalikan skalanya. */
  readBody(index: number, position: Vector3, rotation: Vector3) {
    const body = this.bodies[index]
    if (body.lock === 1) return this.stack.readTile(index, position, rotation)
    const blend = this.leftover / STEP
    position.lerpVectors(body.lastPosition, body.position, blend)
    position.y += atDepth(this.drift, position.z)
    rotation.lerpVectors(body.lastRotation, body.rotation, blend)
    return MathUtils.lerp(body.lastScale, body.scale, blend)
  }

  /** Seberapa jauh panel sudah menjadi ubin di stack, 0 sampai 1. */
  readLock(index: number) {
    return this.bodies[index].lock
  }

  /** Letak dan putaran area sentuh. Di stack area ini diam walaupun ubinnya naik atau turun. */
  readHitArea(index: number, target: Vector3, rotation: Vector3) {
    const { home, position, scale, lock, sink } = this.bodies[index]
    rotation.set(0, 0, 0)
    // Panel yang disimpan tidak bisa disentuh: areanya dipindah jauh ke luar layar.
    if (home.parked || sink > 0 || scale < 0.1 || (this.composition.stack && lock < 1)) {
      target.set(0, 1000, 0)
      return 1
    }
    if (lock === 1) return this.stack.readTile(index, target, rotation, -TILE_HIT_DEPTH)
    target.copy(position)
    target.y += atDepth(this.drift, target.z)
    return home.scale
  }

  /** Langsung ke keadaan akhir, tanpa gerakan (prefers-reduced-motion). */
  settle() {
    this.leftover = 0
    this.grabbedIndex = -1
    this.pressedIndex = -1
    this.thrownIndex = -1
    this.stack.settle()
    this.bodies.forEach((body, index) => {
      body.travel = null
      body.flip = null
      body.fold = 0
      body.sink = 0
      body.glide = 0
      body.lock = this.composition.stack ? 1 : 0
      this.aimHome(body, index, 0)
      body.position.copy(this.goal)
      body.rotation.copy(this.goalRotation)
      body.scale = this.scaleGoal(body, index)
      body.velocity.setScalar(0)
      body.spin.setScalar(0)
      this.remember(body)
    })
  }

  advance(delta: number) {
    if (!(delta > 0)) return
    const frame = Math.min(delta, MAX_DELTA)
    this.leftover += frame
    this.pointer.age += frame
    const { pointer, composition } = this
    this.stack.leanTo(
      pointer.present ? (pointer.x * 2) / composition.view.width : 0,
      pointer.present ? (pointer.y * 2) / composition.view.height : 0,
      this.hovering,
    )
    this.stack.advance(frame)
    const steps = Math.floor(this.leftover / STEP)
    if (steps === 0) return
    this.leftover -= steps * STEP
    this.trackPointer(steps * STEP)
    for (let i = 0; i < steps; i++) this.step()
    this.pointer.fromX = this.pointer.x
    this.pointer.fromY = this.pointer.y
  }

  private remember(body: Body) {
    body.lastPosition.copy(body.position)
    body.lastRotation.copy(body.rotation)
    body.lastScale = body.scale
  }

  private trackPointer(elapsed: number) {
    const { pointer } = this
    const velocityX = (pointer.x - pointer.fromX) / elapsed
    const velocityY = (pointer.y - pointer.fromY) / elapsed
    if (velocityX !== 0 || velocityY !== 0) pointer.age = 0
    const blend = 1 - Math.exp(-elapsed * 28)
    pointer.velocityX = MathUtils.lerp(pointer.velocityX, velocityX, blend)
    pointer.velocityY = MathUtils.lerp(pointer.velocityY, velocityY, blend)
  }

  private travelAll(change: CompositionChange, leaving: readonly number[], delay: number, hurry = 1) {
    const { showcase, stack } = this.composition
    let rank = 0
    this.bodies.forEach((body, index) => {
      if (index === this.grabbedIndex) return
      const { home } = body
      const place = showcase.indexOf(index)
      const flipping = body.flip
      body.glide = 0
      body.fold = 0
      body.flip = null
      if (body.sink > 0) {
        body.sink = 0
        body.lock = 0
        body.scale = 0
      }
      if (stack) {
        body.travel = null
        if (body.lock < 1 && body.scale > 0.02) body.fold = FOLD_TIME
        return
      }
      if (change === 'exchange') {
        // Yang sedang mengecil di balik Arka tidak perlu terbang lagi; ia muncul di barisnya sendiri.
        if (!home.parked && body.scale > home.scale * 0.6) this.startTravel(body, 0, SLIDE_PACE)
        else if (!home.parked) body.flip = { kind: 'in', delay: FLIP_OUT + place * FLIP_GAP, elapsed: 0, from: 0 }
        else {
          const flying = body.travel !== null && body.travel.elapsed < body.travel.duration * 0.9
          body.travel = null
          // Yang belum sempat muncul tidak perlu berputar keluar.
          if (body.scale < 0.02 || (flipping?.kind === 'in' && flipping.delay > 0)) body.scale = 0
          else body.flip = flipping?.kind === 'out' ? flipping : { kind: 'out', delay: flying ? 0 : Math.max(leaving.indexOf(index), 0) * FLIP_GAP, elapsed: 0, from: body.rotation.x }
        }
        return
      }
      if (body.lock === 1 && this.scroll.skills > 0) {
        body.travel = null
        body.sink = SINK_TIME
        if (!home.parked) body.flip = { kind: 'in', delay: SINK_REVEAL + Math.max(place, 0) * FLIP_GAP, elapsed: 0, from: 0 }
        return
      }
      const pace = body.lock > 0 ? STACK_LEAVE_PACE : hurry
      // Ubin yang sudah di luar layar cukup menghilang di sana.
      if (body.lock > 0 && this.isOutside(body)) {
        body.lock = 0
        body.scale = 0
      }
      const wait = home.parked ? 0 : place < 0 ? rank++ * MOVE_GAP : place * SHOW_GAP
      this.startTravel(body, (delay + wait) * pace, pace)
    })
  }

  private isOutside({ position, scale }: Body) {
    const { view, ceiling, panel } = this.composition
    const y = position.y + atDepth(this.drift, position.z)
    const half = (panel.height * scale) / 2
    return y - half > ceiling || y + half < -view.height / 2
  }

  private startTravel(body: Body, delay: number, pace = 1) {
    const { position, rotation, home } = body
    const { figure } = this.composition
    // Panel yang tersimpan muncul lagi dari balik Arka di tempat barunya.
    if (body.scale < 0.02) {
      position.set(figure.x, figure.y + 0.3 * figure.scale, figure.z - 0.7)
      body.lastPosition.copy(position)
      body.velocity.setScalar(0)
    }
    const distance = Math.hypot(home.x - position.x, home.y - position.y)
    body.flip = null
    const crosses = (position.x - figure.x) * (home.x - figure.x) < 0
    body.travel = {
      delay,
      elapsed: 0,
      duration: (0.7 + Math.min(distance * 0.08, 0.45)) * pace,
      from: position.clone(),
      fromRotation: rotation.clone(),
      // Menyeberang lewat belakang, supaya wajah Arka tidak tertutup.
      bend: crosses || home.parked ? -1.2 : Math.min(distance * 0.12, 0.35),
    }
  }

  private step() {
    this.time += STEP
    this.bodies.forEach((body, index) => {
      this.remember(body)
      if (body.sink > 0) {
        this.sinkAway(body, index)
        return
      }
      if (index === this.grabbedIndex) this.followPointer(body)
      else if (body.flip) this.turnOver(body, index, body.flip)
      else if (body.glide > 0) this.glide(body)
      else this.returnHome(body, index)
      this.pushByPointer(body, index)
    })
    this.makeWay(this.grabbedIndex)
    this.makeWay(this.thrownIndex)
    this.bodies.forEach((body, index) => this.integrate(body, index))
  }

  private springTo(body: Body, stiffness: number, damping: number) {
    const c = 2 * damping * Math.sqrt(stiffness)
    for (const axis of AXES) {
      body.velocity[axis] += ((this.goal[axis] - body.position[axis]) * stiffness - body.velocity[axis] * c) * STEP
      body.spin[axis] += ((this.goalRotation[axis] - body.rotation[axis]) * stiffness - body.spin[axis] * c) * STEP
    }
  }

  private followPointer(body: Body) {
    const { pointer, goal, goalRotation } = this
    const shrink = (CAMERA_DISTANCE - GRAB_DEPTH) / CAMERA_DISTANCE
    goal.set(pointer.x * shrink + this.grabOffset.x, pointer.y * shrink + this.grabOffset.y - atDepth(this.drift, GRAB_DEPTH), GRAB_DEPTH)
    // Panel sedikit miring searah geraknya, seperti lembaran yang ditarik.
    goalRotation.set(
      MathUtils.clamp(-body.velocity.y * 0.045, -0.35, 0.35),
      MathUtils.clamp(body.velocity.x * 0.045, -0.35, 0.35),
      0,
    )
    this.springTo(body, 170, 0.85)
  }

  private sinkAway(body: Body, index: number) {
    this.stack.readTile(index, body.position, body.rotation)
    body.position.y -= atDepth(this.drift, body.position.z)
    body.sink -= STEP
    if (body.sink > 0) return
    body.lock = 0
    body.scale = 0
  }

  /** Berputar di tempat pada sumbu mendatarnya. */
  private turnOver(body: Body, index: number, flip: Flip) {
    const { position, rotation, velocity, spin, home } = body
    if (flip.delay > 0) {
      flip.delay -= STEP
      if (flip.kind === 'in') body.scale = 0
      return
    }
    const starting = flip.elapsed === 0
    flip.elapsed += STEP
    velocity.setScalar(0)
    spin.setScalar(0)
    if (flip.kind === 'out') {
      const progress = Math.min(flip.elapsed / FLIP_OUT, 1)
      rotation.x = MathUtils.lerp(flip.from, -Math.PI / 2, progress * progress)
      if (progress < 1) return
      body.scale = 0
    } else {
      const progress = Math.min(flip.elapsed / FLIP_IN, 1)
      this.aimHome(body, index, 1)
      position.copy(this.goal)
      rotation.copy(this.goalRotation)
      rotation.x += (Math.PI / 2) * (1 - progress) ** 3
      body.scale = home.scale
      // Tempat lamanya bisa jauh; tanpa ini panel terlihat sekejap di tengah jalan.
      if (starting) this.remember(body)
      if (progress < 1) return
    }
    body.flip = null
  }

  /** Meluncur dan melambat, lalu pulang. */
  private glide(body: Body) {
    body.glide -= STEP
    body.velocity.multiplyScalar(1 - 3.2 * STEP)
    body.velocity.z += ((0.3 - body.position.z) * 30 - body.velocity.z * 8) * STEP
    body.spin.multiplyScalar(1 - 4 * STEP)
    if (body.glide > 0) return
    this.startTravel(body, 0)
  }

  /** Isi `goal` dan `goalRotation` dengan tempat panel saat tidak disentuh. */
  private aimHome({ home, phase }: Body, index: number, floating: number) {
    const { goal, goalRotation, time } = this
    if (this.composition.stack) {
      this.stack.readTile(index, goal, goalRotation)
      goal.y -= atDepth(this.drift, goal.z)
      return
    }
    if (index === this.activeIndex && !home.parked) {
      // Maju ke kamera tanpa bergeser di layar, supaya tidak menimpa panel di sebelahnya.
      const shrink = (CAMERA_DISTANCE - home.z - ACTIVE_DEPTH) / (CAMERA_DISTANCE - home.z)
      goal.set(home.x * shrink, home.y * shrink, home.z + ACTIVE_DEPTH)
      goalRotation.set(0, Math.atan2(-home.x, CAMERA_DISTANCE) + home.rotationY * 0.25, 0)
      return
    }
    const sway = floating * home.scale
    goal.set(
      home.x,
      home.y + Math.sin(time * 0.7 + phase) * 0.007 * sway,
      home.z + Math.sin(time * 0.45 + phase * 1.7) * 0.04 * sway,
    )
    goalRotation.set(
      home.rotationX + Math.sin(time * 0.55 + phase * 1.3) * 0.015 * floating,
      home.rotationY + Math.sin(time * 0.4 + phase) * 0.025 * floating,
      home.rotationZ,
    )
  }

  private returnHome(body: Body, index: number) {
    const { goal, goalRotation } = this
    const { travel } = body
    this.aimHome(body, index, 1)
    if (this.composition.stack) {
      if (body.fold > 0) {
        body.fold -= STEP
        body.lock = 0
        body.velocity.setScalar(0)
        body.spin.setScalar(0)
        return
      }
      body.lock = 1
      body.position.copy(goal)
      body.rotation.copy(goalRotation)
      body.velocity.setScalar(0)
      body.spin.setScalar(0)
      return
    }
    body.lock = Math.max(body.lock - STEP / UNLOCK_TIME, 0)

    if (travel) {
      if (travel.delay > 0) {
        travel.delay -= STEP
        goal.copy(travel.from)
        goalRotation.copy(travel.fromRotation)
        this.springTo(body, 60, 1)
        return
      }
      travel.elapsed += STEP
      const progress = Math.min(travel.elapsed / travel.duration, 1)
      const eased = smooth(progress)
      goal.lerpVectors(travel.from, goal, eased)
      goal.z += Math.sin(eased * Math.PI) * travel.bend
      goalRotation.lerpVectors(travel.fromRotation, goalRotation, eased)
      this.springTo(body, 160, 0.95)
      if (progress < 1) return
      body.travel = null
      if (this.thrownIndex === index) this.thrownIndex = -1
      return
    }

    if (index === this.pressedIndex) goal.z -= 0.12
    this.springTo(body, index === this.activeIndex ? 80 : 34, 0.85)
  }

  private pushByPointer(body: Body, index: number) {
    const { pointer, composition } = this
    if (composition.stack || !pointer.present || index === this.grabbedIndex || index === this.pressedIndex || index === this.activeIndex) return
    const speed = Math.min(Math.hypot(pointer.velocityX, pointer.velocityY), 8)
    if (speed < 0.15) return

    // Titik terdekat pada lintasan pointer, supaya sapuan cepat tidak melompati panel.
    const shrink = (CAMERA_DISTANCE - body.position.z) / CAMERA_DISTANCE
    const fromX = pointer.fromX * shrink
    const fromY = (pointer.fromY - this.drift) * shrink
    const pathX = pointer.x * shrink - fromX
    const pathY = (pointer.y - pointer.fromY) * shrink
    const length = pathX * pathX + pathY * pathY
    const along =
      length > 0
        ? MathUtils.clamp(((body.position.x - fromX) * pathX + (body.position.y - fromY) * pathY) / length, 0, 1)
        : 0
    const dx = body.position.x - fromX - pathX * along
    const dy = body.position.y - fromY - pathY * along
    const distance = Math.hypot(dx, dy) || 0.001
    const reach = 0.25 + body.scale * 0.55
    if (distance > reach) return

    const power = (1 - distance / reach) * speed * 3.4 * STEP
    const pushX = (dx / distance) * 0.5 + (pointer.velocityX / speed) * 0.5
    const pushY = (dy / distance) * 0.5 + (pointer.velocityY / speed) * 0.5
    body.velocity.x += pushX * power
    body.velocity.y += pushY * power
    body.velocity.z -= power * 0.4
    body.spin.x -= pushY * power * 1.6
    body.spin.y += pushX * power * 1.6
  }

  /** Panel lain menyingkir pelan dari panel yang sedang diseret atau dilempar. */
  private makeWay(index: number) {
    if (index < 0) return
    const { panel } = this.composition
    const moving = this.bodies[index]
    this.bodies.forEach((body, other) => {
      if (other === index || other === this.grabbedIndex || body.travel || body.home.parked) return
      const reach = (moving.scale + body.scale) / 2
      const dx = body.position.x - moving.position.x
      const dy = body.position.y - moving.position.y
      const overlapX = reach * panel.width - Math.abs(dx)
      const overlapY = reach * panel.height - Math.abs(dy)
      if (overlapX <= 0 || overlapY <= 0) return
      const share = Math.min(overlapX / panel.width, overlapY / panel.height)
      body.velocity.z -= share * 16 * STEP
      body.velocity.y += Math.sign(dy || 1) * share * 7 * STEP
    })
  }

  private scaleGoal({ home }: Body, index: number) {
    if (home.parked) return 0
    if (this.composition.stack) return this.stack.readScale(index)
    if (index === this.pressedIndex && index !== this.grabbedIndex) return home.scale * 0.96
    return home.scale * (index === this.activeIndex || index === this.grabbedIndex ? 1.05 : 1)
  }

  private integrate(body: Body, index: number) {
    const { view, ceiling, panel } = this.composition
    const { position, velocity, rotation, spin, home, travel } = body

    if (body.fold > 0) body.scale *= 1 - 13 * STEP
    else if (body.lock === 1) body.scale = this.stack.readScale(index)
    else if (!body.flip && (!travel || travel.delay <= 0)) {
      // Panel mengecil atau membesar di balik Arka, bukan di tempatnya semula.
      const early = travel && travel.elapsed < travel.duration * 0.45
      const rate = home.parked ? (early ? 1.2 : 9) : early ? 3.5 : 6
      body.scale += (this.scaleGoal(body, index) - body.scale) * (1 - Math.exp(-rate * STEP))
    }
    position.addScaledVector(velocity, STEP)
    rotation.addScaledVector(spin, STEP)

    if (!Number.isFinite(position.lengthSq() + velocity.lengthSq() + rotation.lengthSq() + spin.lengthSq())) {
      position.set(home.x, home.y, home.z)
      rotation.set(home.rotationX, home.rotationY, home.rotationZ)
      velocity.setScalar(0)
      spin.setScalar(0)
      this.remember(body)
    }
    if (index !== this.grabbedIndex && body.glide <= 0) return

    // Panel yang diseret atau dilempar tetap di dalam layar.
    const zoom = (CAMERA_DISTANCE - position.z) / CAMERA_DISTANCE
    const wall = Math.max((view.width / 2) * zoom - (panel.width * body.scale) / 2, 0)
    const halfHeight = (panel.height * body.scale) / 2
    this.stopAt(body, 'x', -wall, wall)
    this.stopAt(body, 'y', (-view.height / 2 - this.drift) * zoom + halfHeight, (ceiling - this.drift) * zoom - halfHeight)
  }

  private stopAt({ position, velocity }: Body, axis: 'x' | 'y', min: number, max: number) {
    if (position[axis] >= min && position[axis] <= max) return
    position[axis] = MathUtils.clamp(position[axis], min, max)
    velocity[axis] *= -0.2
  }
}
