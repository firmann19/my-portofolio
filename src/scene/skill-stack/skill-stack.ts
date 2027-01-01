import { Euler, MathUtils, Vector3 } from 'three'
import type { SkillLayer } from '@/data/portfolio'
import { atDepth } from '../shared/camera'
import { Follow } from '../shared/follow'
import { DECK_THICKNESS, STACK_LAYERS, TILE_FLOAT, TILE_REST, type StackLayout } from './layout'

/** Kecepatan dek berpindah, dan jeda antar dek supaya geraknya beruntun. */
const DECK_SPEED = 6.5
const DECK_DELAY = 0.07
/** Dek muncul dari bawah ke atas, dan pergi lebih cepat daripada datangnya. */
const BUILD_DELAY = 0.05
const BUILD_SPEED = 9
const LEAVE_SPEED = 18
/** Ubin tumbuh di deknya sendiri setelah dek itu hampir terbuka, lalu jatuh pelan ke tempatnya. */
const TILE_DELAY = 0.09
const TILE_GAP = 0.012
const TILE_SPEED = 15
const TILE_DROP = 0.16
/** Tinggi ubin yang dipilih dan kedalaman ubin yang ditekan, dalam lebar satu ubin. */
const ACTIVE_LIFT = 0.08
const PRESS_DEPTH = 0.008 - TILE_FLOAT
const STIFFNESS = 420
const DAMPING = 17
/** Riak di sekitar ubin yang ditekan atau dipilih. */
const WAVE_SPEED = 5.2
const WAVE_TIME = 0.9
const WAVES_MAX = 3
/** Stack ikut menoleh sedikit ke arah pointer. */
const LEAN_TILT = 0.05
const LEAN_YAW = 0.07
const STEP = 1 / 240

interface Deck {
  slide: Follow
  rise: Follow
  scale: Follow
  light: Follow
  presence: Follow
  /** Sisa waktu sebelum dek mengikuti keadaan baru. */
  wait: number
  buildWait: number
}

interface Tile {
  lift: number
  speed: number
  grown: Follow
  /** Sisa waktu sebelum ubin mulai tumbuh. */
  wait: number
}

interface Wave {
  tile: number
  age: number
  strength: number
}

/**
 * Tiga dek bertumpuk dengan ubin skill di atasnya. Semua ubin menempel pada deknya; geraknya sendiri
 * hanya naik dan turun. Tidak bergantung pada React.
 */
export class SkillStack {
  private layout: StackLayout | null = null
  private present = false
  private focus: SkillLayer | null = null
  private readonly rig = { x: new Follow(), y: new Follow(), unit: new Follow(1), tilt: new Follow(), yaw: new Follow() }
  private readonly decks: Deck[] = STACK_LAYERS.map(() => ({
    slide: new Follow(),
    rise: new Follow(),
    scale: new Follow(1),
    light: new Follow(),
    presence: new Follow(),
    wait: 0,
    buildWait: 0,
  }))
  private readonly tiles: Tile[] = []
  private waves: Wave[] = []
  private active = -1
  private pressed = -1
  private time = 0
  private readonly lean = { x: 0, y: 0, held: false }
  /** Bertambah setiap ubin dipilih atau ditekan, supaya cahaya di penghubung ikut berlari. */
  pulseAge = Infinity
  /** Geseran tegak mengikuti gulir halaman, diukur di layar. Tidak lewat pegas, jadi selalu seirama dengan teksnya. */
  private scrolled = 0
  /** Geseran yang sama, untuk kedalaman tempat stack berada. */
  private shift = 0

  private readonly euler = new Euler()
  private readonly corner = new Vector3()

  /** null: stack bubar, dan ubinnya sudah pergi ke susunan lain. */
  setLayout(layout: StackLayout | null) {
    if (!layout) {
      this.present = false
      for (const tile of this.tiles) tile.wait = 0
      return
    }
    const arriving = !this.present
    this.layout = layout
    this.present = true
    layout.plan.slots.forEach((_, index) => (this.tiles[index] ??= { lift: 0, speed: 0, grown: new Follow(), wait: 0 }))
    if (!arriving) return
    this.waves = []
    this.decks.forEach((deck, index) => {
      deck.wait = 0
      deck.buildWait = (STACK_LAYERS.length - 1 - index) * BUILD_DELAY
    })
    const seated = STACK_LAYERS.map(() => 0)
    layout.plan.slots.forEach(({ deck }, index) => {
      const tile = this.tiles[index]
      if (tile.grown.value < 0.02) {
        tile.lift = TILE_DROP
        tile.speed = 0
      }
      tile.wait = this.decks[deck].buildWait + TILE_DELAY + seated[deck]++ * TILE_GAP
    })
    // Mulai dari susunan rapat di tempatnya, kecuali kalau sisa stack lama masih terlihat.
    if (this.decks.every(({ presence }) => presence.value < 0.02)) this.snapTo('closed', false)
  }

  setShift(scrolled: number) {
    this.scrolled = scrolled
    this.matchDepth()
  }

  /**
   * Benda yang lebih jauh tampak bergeser lebih sedikit. Yang disamakan dengan halaman adalah tepi yang berdekatan
   * dengan teks: tepi bawah saat stack pergi ke atas, dan tepi atas saat masih di bawah.
   */
  private matchDepth() {
    const { layout, corner } = this
    this.shift = 0
    if (!layout || this.scrolled === 0) return
    const side = this.scrolled > 0 ? -1 : 1
    const deck = side < 0 ? this.decks.length - 1 : 0
    let edge = -Infinity
    let depth = 0
    for (const x of [-0.5, 0.5]) {
      this.place(deck, corner.set(x * layout.plan.width, (side * layout.plan.height) / 2, (side * DECK_THICKNESS) / 2))
      if (side * corner.y < edge) continue
      edge = side * corner.y
      depth = corner.z
    }
    this.shift = atDepth(this.scrolled, depth)
  }

  setFocus(focus: SkillLayer | null) {
    if (focus === this.focus) return
    this.focus = focus
    const center = focus ? STACK_LAYERS.indexOf(focus) : 1
    this.decks.forEach((deck, index) => {
      deck.wait = Math.abs(index - center) * DECK_DELAY
    })
  }

  setActive(index: number) {
    if (index === this.active) return
    this.active = index
    if (index >= 0) this.ripple(index, 0.55)
  }

  press(index: number) {
    this.pressed = index
    if (index >= 0) this.ripple(index, 1)
  }

  /** Ketukan singkat: turun, lalu memantul kembali. */
  tap(index: number) {
    const tile = this.tiles[index]
    if (!tile) return
    tile.speed = Math.min(tile.speed, -2.4)
    this.ripple(index, 1)
  }

  /** `x` dan `y`: letak pointer, -1 sampai 1. `held`: ada ubin di bawah pointer, jadi stack tidak boleh bergeser. */
  leanTo(x: number, y: number, held: boolean) {
    this.lean.held = held
    if (held) return
    this.lean.x = x
    this.lean.y = y
  }

  get visible() {
    return this.decks.some(({ presence }) => presence.value > 0.01)
  }

  get clock() {
    return this.time
  }

  advance(delta: number) {
    if (!this.layout || (!this.present && !this.visible)) return
    const { layout, lean, rig } = this
    this.time += delta
    this.pulseAge += delta
    this.waves = this.waves.filter((wave) => (wave.age += delta) < WAVE_TIME)

    const pose = layout.poses[this.present ? this.focus ?? 'closed' : 'closed']
    rig.x.step(pose.x, DECK_SPEED, delta)
    rig.y.step(pose.y, DECK_SPEED, delta)
    rig.unit.step(pose.unit, DECK_SPEED, delta)
    if (!lean.held) {
      const sway = Math.sin(this.time * 0.5) * 0.012
      rig.tilt.step(layout.tilt + lean.y * LEAN_TILT, 3, delta)
      rig.yaw.step(layout.yaw + lean.x * LEAN_YAW + sway, 3, delta)
    }
    this.decks.forEach((deck, index) => {
      const goal = pose.decks[index]
      deck.buildWait -= delta
      const build = this.present && deck.buildWait <= 0 ? 1 : 0
      deck.presence.step(build, this.present ? BUILD_SPEED : LEAVE_SPEED, delta)
      deck.light.step(this.lightOf(index), 5, delta)
      deck.wait -= delta
      if (deck.wait > 0) return
      deck.slide.step(goal.slide, DECK_SPEED, delta)
      deck.rise.step(goal.rise, DECK_SPEED, delta)
      deck.scale.step(goal.scale, DECK_SPEED, delta)
    })

    this.matchDepth()

    const steps = Math.max(1, Math.ceil(delta / STEP))
    const step = delta / steps
    this.tiles.forEach((tile, index) => {
      tile.wait -= delta
      if (tile.wait > 0) return
      tile.grown.step(this.present ? 1 : 0, this.present ? TILE_SPEED : LEAVE_SPEED, delta)
      const goal = this.liftGoal(index)
      for (let i = 0; i < steps; i++) {
        tile.speed += ((goal - tile.lift) * STIFFNESS - tile.speed * DAMPING) * step
        tile.lift = Math.max(tile.lift + tile.speed * step, PRESS_DEPTH)
      }
    })
  }

  /** Langsung ke keadaan akhir, tanpa gerakan. */
  settle() {
    this.waves = []
    this.pulseAge = Infinity
    this.pressed = -1
    if (!this.present) this.decks.forEach(({ presence }) => presence.snap(0))
    else {
      this.snapTo(this.focus ?? 'closed', true)
      this.matchDepth()
      this.tiles.forEach((tile, index) => {
        tile.lift = this.liftGoal(index)
        tile.speed = 0
        tile.wait = 0
        tile.grown.snap(1)
      })
    }
  }

  /** Tulis letak dan putaran satu dek, dan kembalikan skalanya. 0: tidak terlihat. */
  readDeck(index: number, position: Vector3, rotation: Vector3) {
    const { presence, scale } = this.decks[index]
    if (!this.layout || presence.value < 0.01) return 0
    this.place(index, position.set(0, 0, 0))
    this.readRotation(rotation)
    return this.rig.unit.value * scale.value * presence.value
  }

  /** Cahaya satu dek: 0 redup, 1 sedang dibaca. */
  readLight(deck: number) {
    return this.decks[deck].light.value
  }

  /** Titik di sebuah dek, dalam satuan ubin dari pusatnya. Selama deknya merekah, titik ini ikut merapat ke tengah. */
  readPoint(deck: number, x: number, y: number, height: number, target: Vector3) {
    return this.place(deck, target.set(x, y, height).multiplyScalar(this.decks[deck].presence.value))
  }

  deckOf(tile: number) {
    return this.layout?.plan.slots[tile]?.deck ?? 0
  }

  get plan() {
    return this.layout?.plan ?? null
  }

  /** `fixedLift`: abaikan naik turunnya ubin, untuk area hover yang tidak boleh ikut bergerak. */
  readTile(index: number, position: Vector3, rotation: Vector3, fixedLift?: number) {
    const slot = this.layout?.plan.slots[index]
    if (!slot) return 0
    const lift = fixedLift ?? this.tiles[index].lift + this.waveAt(index)
    this.place(slot.deck, position.set(slot.x, slot.y, TILE_REST + lift))
    this.readRotation(rotation)
    return this.readScale(index)
  }

  /** Pendar riak yang sedang melewati ubin ini, 0 sampai 1. */
  readGlow(index: number) {
    return Math.min(Math.abs(this.waveAt(index)) * 28, 1)
  }

  readScale(index: number) {
    return this.rig.unit.value * this.decks[this.deckOf(index)].scale.value * (this.tiles[index]?.grown.value ?? 0)
  }

  private readRotation(rotation: Vector3) {
    rotation.set(-this.rig.tilt.value, 0, this.rig.yaw.value)
  }

  private place(index: number, target: Vector3) {
    const { rig, layout } = this
    const deck = this.decks[index]
    const grown = deck.presence.value
    target.multiplyScalar(deck.scale.value)
    target.y += deck.slide.value
    // Saat baru dibangun, dek merekah dari tengah stack.
    target.z += deck.rise.value * (0.35 + 0.65 * grown)
    target.multiplyScalar(rig.unit.value).applyEuler(this.euler.set(-rig.tilt.value, 0, rig.yaw.value))
    target.x += rig.x.value
    target.y += rig.y.value + this.shift
    target.z += layout?.z ?? 0
    return target
  }

  private lightOf(index: number) {
    if (this.active >= 0 && this.deckOf(this.active) === index) return 1
    if (this.focus === null) return 0.6
    return STACK_LAYERS[index] === this.focus ? 1 : 0.22
  }

  private liftGoal(index: number) {
    if (index === this.pressed) return PRESS_DEPTH
    return index === this.active ? ACTIVE_LIFT : 0
  }

  private ripple(tile: number, strength: number) {
    this.pulseAge = 0
    this.waves = [...this.waves, { tile, age: 0, strength }].slice(-WAVES_MAX)
  }

  private waveAt(index: number) {
    const slots = this.layout?.plan.slots
    if (!slots) return 0
    const slot = slots[index]
    let height = 0
    for (const { tile, age, strength } of this.waves) {
      const source = slots[tile]
      if (tile === index || source.deck !== slot.deck) continue
      const distance = Math.hypot(source.x - slot.x, (source.y - slot.y) * 1.6)
      const late = age - distance / WAVE_SPEED
      if (late <= 0) continue
      const fade = 1 - MathUtils.smoothstep(age, WAVE_TIME * 0.55, WAVE_TIME)
      height -= (Math.sin(late * 17) * Math.exp(-late * 6) * strength * fade * 0.075) / (0.6 + distance)
    }
    return height
  }

  private snapTo(state: 'closed' | SkillLayer, built: boolean) {
    const { layout, rig } = this
    if (!layout) return
    const pose = layout.poses[state]
    rig.x.snap(pose.x)
    rig.y.snap(pose.y)
    rig.unit.snap(pose.unit)
    rig.tilt.snap(layout.tilt)
    rig.yaw.snap(layout.yaw)
    this.decks.forEach((deck, index) => {
      deck.slide.snap(pose.decks[index].slide)
      deck.rise.snap(pose.decks[index].rise)
      deck.scale.snap(pose.decks[index].scale)
      deck.presence.snap(built ? 1 : 0)
      deck.light.snap(this.lightOf(index))
    })
  }
}
