import { MathUtils } from 'three'
import type { FigurePlace, VanishState } from '../types'

const { clamp, lerp, smoothstep } = MathUtils

export const MAX_FRAGMENTS = 230
const MOBILE_FRAGMENTS = 120
/** Satu dari sekian serpihan berupa simbol kode, sisanya kotak kecil. */
const GLYPH_EVERY = 7
/** Petak 0 di atlas adalah kotak; sisanya simbol. */
export const GLYPHS = ['{', '}', '<', '/', '>', ';'] as const

/** Lama tiap tahap, dalam detik. Seluruhnya sekitar tiga detik. */
const LEAVE_TIME = 0.95
const AWAY_TIME = 0.95
const RETURN_TIME = 1.05
/** Tujuan bisa berganti di tengah jalan, tetapi Arka tidak boleh hilang lebih lama dari ini. */
const MAX_AWAY_TIME = 1.7
const REROUTE_TIME = 0.6
/** Badan yang baru mulai tersusun masih bisa terurai lagi, asal belum selama ini. */
const REVERSE_BEFORE = 2.4
const MAX_DELTA = 0.1

/** Bagian `amount` yang ditentukan tinggi; sisanya acak per petak. Dipakai juga oleh shader badan di model/material.ts. */
export const DISSOLVE_SWEEP = 0.7

interface Fragment {
  /** Tempatnya di badan, dalam satuan Arka. */
  seatX: number
  seatY: number
  seatZ: number
  /** Nilai `amount` saat serpihan ini lepas, dan saat ia menyatu lagi. */
  launch: number
  /** 0: baru lepas. 1: tiba. Kurang dari 0: masih menempel. */
  progress: number
  age: number
  size: number
  tile: number
  tint: number
  driftX: number
  driftY: number
  driftZ: number
  phase: number
  tilt: number
}

/** Setengah lebar siluet Arka di ketinggian tertentu. */
function halfWidthAt(y: number) {
  if (y > 1.12) return 0.26
  if (y > 0.05) return 0.6
  if (y > -0.6) return 0.36
  return 0.3
}

function copyPlace(target: FigurePlace, { x, y, z, scale }: FigurePlace) {
  target.x = x
  target.y = y
  target.z = z
  target.scale = scale
}

/**
 * Arka yang terurai menjadi piksel dan simbol kode, melayang, lalu tersusun lagi di tempat tujuan.
 * Tidak bergantung pada React. Waktu tahapnya berjalan sendiri, jadi Arka selalu kembali.
 */
export class FigureFragments {
  /** Dibaca Arka di setiap frame. Objeknya selalu sama. */
  readonly vanish: VanishState = { phase: 'here', amount: 0 }

  count = 0
  /** Data siap unggah: [x, y, z, ukuran] dan [kemiringan, petak atlas, kejernihan, warna aksen]. */
  readonly places = new Float32Array(MAX_FRAGMENTS * 4)
  readonly looks = new Float32Array(MAX_FRAGMENTS * 4)

  private readonly random: () => number
  private readonly fragments: Fragment[]
  private total = MAX_FRAGMENTS
  private time = 0
  private elapsed = 0
  private stage = 0
  private awayTime = AWAY_TIME

  private readonly from: FigurePlace = { x: 0, y: 0, z: 0, scale: 1 }
  /** Tujuan, dan versinya yang dihaluskan supaya perubahan arah tidak patah. */
  private readonly to: FigurePlace = { x: 0, y: 0, z: 0, scale: 1 }
  private readonly aim: FigurePlace = { x: 0, y: 0, z: 0, scale: 1 }
  private halfWidth = 4
  private bottom = -2.7
  private top = 2.3

  constructor(random: () => number = Math.random) {
    this.random = random
    this.fragments = Array.from({ length: MAX_FRAGMENTS }, () => ({
      seatX: 0,
      seatY: 0,
      seatZ: 0,
      launch: 0,
      progress: -1,
      age: 0,
      size: 0,
      tile: 0,
      tint: 0,
      driftX: 0,
      driftY: 0,
      driftZ: 0,
      phase: 0,
      tilt: 0,
    }))
  }

  /** Ada yang perlu digambar. */
  get active() {
    return this.vanish.phase !== 'here'
  }

  setBounds(view: { width: number; height: number }, ceiling: number) {
    this.halfWidth = view.width / 2
    this.bottom = -view.height / 2
    this.top = ceiling
  }

  /** Mulai terurai di `from`, dan tersusun lagi di `to`. */
  start(from: FigurePlace, to: FigurePlace, mobile: boolean) {
    if (this.vanish.phase !== 'here') return
    copyPlace(this.from, from)
    copyPlace(this.to, to)
    copyPlace(this.aim, to)
    this.total = mobile ? MOBILE_FRAGMENTS : MAX_FRAGMENTS
    this.elapsed = 0
    this.awayTime = AWAY_TIME
    this.enter('leaving')
    this.vanish.amount = 0
    for (let i = 0; i < this.total; i++) this.place(this.fragments[i], i, mobile)
  }

  /** Tujuan baru: serpihan berbelok ke sana. Aman dipanggil kapan saja. */
  reroute(to: FigurePlace) {
    const { vanish } = this
    if (vanish.phase === 'here') return
    const distance = Math.hypot(to.x - this.to.x, to.y - this.to.y)
    copyPlace(this.to, to)
    if (distance < 0.5) return
    if (vanish.phase === 'away') {
      this.awayTime = Math.min(Math.max(this.awayTime, this.stage + REROUTE_TIME), MAX_AWAY_TIME)
    } else if (vanish.phase === 'returning' && vanish.amount > 0.6 && this.elapsed < REVERSE_BEFORE) {
      // Baru sebagian kecil yang tersusun: terurai lagi, lalu pindah.
      vanish.phase = 'leaving'
      this.stage = vanish.amount * LEAVE_TIME
      this.awayTime = REROUTE_TIME / 2
      copyPlace(this.from, this.aim)
    }
  }

  /** Arka langsung utuh, tanpa sisa. */
  reset() {
    this.vanish.phase = 'here'
    this.vanish.amount = 0
    this.count = 0
  }

  advance(delta: number) {
    if (!this.active || !(delta > 0)) return
    const time = Math.min(delta, MAX_DELTA)
    this.time += time
    this.advanceStage(time)
    const follow = 1 - Math.exp(-5 * time)
    for (const axis of ['x', 'y', 'z', 'scale'] as const) this.aim[axis] += (this.to[axis] - this.aim[axis]) * follow
    this.write(time)
  }

  private between(min: number, max: number) {
    return min + (max - min) * this.random()
  }

  private place(fragment: Fragment, index: number, mobile: boolean) {
    const height = (index + this.random()) / this.total
    const y = lerp(-1.55, 1.56, height)
    const side = this.between(-1, 1)
    const glyph = index % GLYPH_EVERY === 3
    fragment.seatX = side * halfWidthAt(y)
    fragment.seatY = y
    fragment.seatZ = this.between(-0.05, 0.22)
    fragment.launch = height * DISSOLVE_SWEEP + this.random() * (1 - DISSOLVE_SWEEP)
    fragment.progress = -1
    fragment.age = 0
    const fine = this.random() ** 1.6
    fragment.size = (glyph ? this.between(0.085, 0.14) : lerp(0.022, 0.06, fine)) * (mobile ? 1.25 : 1)
    fragment.tile = glyph ? 1 + Math.floor(this.random() * GLYPHS.length) : 0
    fragment.tint = this.random() < (glyph ? 0.45 : 0.13) ? 1 : 0
    // Melayang ke luar dan sedikit ke atas, tidak meledak.
    fragment.driftX = side * this.between(0.25, 0.75) + this.between(-0.2, 0.2)
    fragment.driftY = this.between(-0.12, 0.62)
    fragment.driftZ = this.between(-0.35, 0.6)
    fragment.phase = this.random() * Math.PI * 2
    fragment.tilt = glyph ? this.between(-0.3, 0.3) : 0
  }

  private advanceStage(delta: number) {
    const { vanish } = this
    this.elapsed += delta
    this.stage += delta
    if (vanish.phase === 'leaving') {
      vanish.amount = Math.min(this.stage / LEAVE_TIME, 1)
      if (vanish.amount === 1) this.enter('away')
    } else if (vanish.phase === 'away') {
      if (this.stage >= this.awayTime) this.enter('returning')
    } else if (vanish.phase === 'returning') {
      vanish.amount = Math.max(1 - this.stage / RETURN_TIME, 0)
      if (vanish.amount === 0) this.enter('here')
    }
  }

  private enter(phase: VanishState['phase']) {
    this.vanish.phase = phase
    this.stage = 0
  }

  /** Waktu sampai serpihan ini harus tiba di badan. */
  private timeLeft({ launch }: Fragment) {
    const arrival = (1 - launch) * RETURN_TIME
    if (this.vanish.phase === 'returning') return arrival - this.stage
    if (this.vanish.phase === 'away') return this.awayTime - this.stage + arrival
    return LEAVE_TIME - this.stage + this.awayTime + arrival
  }

  private write(delta: number) {
    const { from, aim, places, looks, vanish } = this
    this.count = 0
    if (vanish.phase === 'here') return
    for (let i = 0; i < this.total; i++) {
      const fragment = this.fragments[i]
      if (fragment.progress < 0) {
        if (vanish.phase !== 'leaving' || vanish.amount < fragment.launch) continue
        fragment.progress = 0
      }
      const left = this.timeLeft(fragment)
      if (left <= 0) continue
      // Laju dihitung dari sisa waktu, jadi tetap mulus walau jadwal tibanya berubah.
      fragment.progress = Math.min(fragment.progress + ((1 - fragment.progress) * delta) / Math.max(left, delta), 1)
      fragment.age += delta

      const { progress, phase, age } = fragment
      const travel = progress * progress * progress * (progress * (progress * 6 - 15) + 10)
      const scale = lerp(from.scale, aim.scale, travel)
      const open = Math.sin(Math.PI * Math.min(progress, 1)) ** 0.8 * scale
      const wave = age * 1.3 + phase
      const x =
        lerp(from.x + fragment.seatX * from.scale, aim.x + fragment.seatX * aim.scale, travel) +
        (fragment.driftX + Math.sin(wave) * 0.1) * open
      const y =
        lerp(from.y + fragment.seatY * from.scale, aim.y + fragment.seatY * aim.scale, travel) +
        (fragment.driftY + Math.cos(wave * 0.8) * 0.08) * open
      const shown = smoothstep(age, 0, 0.14) * smoothstep(left, 0, 0.2)
      const margin = 0.08
      const at = this.count * 4
      places[at] = clamp(x, margin - this.halfWidth, this.halfWidth - margin)
      places[at + 1] = clamp(y, this.bottom + margin, this.top - margin)
      places[at + 2] = lerp(from.z, aim.z, travel) + (fragment.seatZ + fragment.driftZ * open) * scale
      places[at + 3] = fragment.size * scale * lerp(0.4, 1, shown)
      looks[at] = fragment.tilt * Math.sin(wave * 0.7)
      looks[at + 1] = fragment.tile
      looks[at + 2] = shown
      looks[at + 3] = fragment.tint
      this.count++
    }
  }
}
