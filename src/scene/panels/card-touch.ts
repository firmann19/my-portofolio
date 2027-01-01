import { skills } from '@/data/portfolio'
import { cursorCue } from '@/stores/cursor-cue'
import { listenForFirstGesture, playKey } from '@/utils/key-sound'

/** Mouse yang bergeser kurang dari ini, dalam px, dianggap diam. Rodanya sering menggoyang mouse sedikit. */
const REST_RADIUS = 6
/** Setelah diam selama ini, dalam ms, geraknya dihitung dari awal lagi. */
const REST_TIME = 400
/** Selama ini, dalam ms, setelah guliran terakhir, halamannya masih dianggap bergulir. */
const SCROLL_REST = 150
/** Ekor guliran halus bergerak kurang dari ini, dalam px, di tiap langkah dan tidak lagi terasa sebagai gerakan. */
const SCROLL_STEP = 3
/** Jarak terpendek antar bunyi sentuhan, dalam ms, supaya sapuan cepat tidak menumpuk. */
const TOUCH_GAP = 50

/**
 * Kartu yang disentuh pengunjung: bunyinya, dan isyaratnya untuk kursor. Kartu yang melayang atau tergulir
 * ke bawah mouse yang diam tidak berbunyi; baru berbunyi setelah mouse-nya sungguh digerakkan di atasnya.
 */
export class CardTouch {
  /** Kartu di bawah mouse, atau -1. */
  private card = -1
  /** Kartu itu sudah berbunyi. */
  private heard = false
  private held: { pointerId: number } | null = null
  private byFinger = false
  /** true hanya selama event gerak dari pengunjung. Di luar itu, adegannya sendiri yang memeriksa ulang isi di bawah mouse. */
  private moving = false
  private readonly mouse = { x: 0, y: 0, at: -Infinity }
  private readonly rest = { x: 0, y: 0 }
  private scrolledAt = -Infinity
  private scrolledTo = 0
  private playedAt = -Infinity

  /** Memasang pendengarnya, dan mengembalikan fungsi untuk melepasnya. */
  listen() {
    this.scrolledTo = window.scrollY
    const passive = { passive: true }
    const early = { passive: true, capture: true }
    const stopGestures = listenForFirstGesture()
    window.addEventListener('pointermove', this.startMove, early)
    window.addEventListener('pointermove', this.endMove, passive)
    window.addEventListener('scroll', this.scroll, passive)
    window.addEventListener('pointerup', this.lift, early)
    window.addEventListener('pointercancel', this.lift, early)
    return () => {
      stopGestures()
      window.removeEventListener('pointermove', this.startMove, early)
      window.removeEventListener('pointermove', this.endMove)
      window.removeEventListener('scroll', this.scroll)
      window.removeEventListener('pointerup', this.lift, early)
      window.removeEventListener('pointercancel', this.lift, early)
      this.held = null
      cursorCue.pressed = false
      this.leave()
    }
  }

  /** Dipanggil di tiap gerakan mouse di atas kartu, juga saat kartunya yang datang ke mouse yang diam. */
  enter(index: number) {
    if (this.held) return
    if (index !== this.card) {
      this.card = index
      this.heard = false
      if (!this.moving) this.startFromHere()
    }
    cursorCue.card = skills[index].layer
    if (this.heard || !this.moving || !this.hasMoved()) return
    const now = performance.now()
    if (now - this.playedAt < TOUCH_GAP) return
    this.heard = true
    this.playedAt = now
    playKey('touch', skills[index])
  }

  leave() {
    if (this.held) return
    this.card = -1
    cursorCue.card = null
  }

  press(index: number, { pointerId, pointerType }: PointerEvent) {
    this.byFinger = pointerType === 'touch'
    // Jari yang turun bisa jadi sedang menggulir halaman; bunyinya menunggu tap() atau grab().
    if (this.byFinger) return
    this.card = index
    this.heard = true
    this.held = { pointerId }
    cursorCue.card = skills[index].layer
    cursorCue.pressed = true
    playKey('press', skills[index])
  }

  /** Kartu mulai diseret. Dengan mouse, bunyinya sudah terdengar saat ditekan. */
  grab(index: number, pointerId: number) {
    if (this.held) return
    this.card = index
    this.held = { pointerId }
    playKey('press', skills[index])
  }

  tap(index: number) {
    if (this.byFinger) playKey('tap', skills[index])
  }

  /** Section berganti: kartu yang tadi di bawah mouse sudah pergi. */
  moveAway() {
    this.leave()
    this.startFromHere()
  }

  private readonly startMove = ({ clientX: x, clientY: y, pointerType }: PointerEvent) => {
    if (pointerType === 'touch') return
    this.moving = true
    const now = performance.now()
    const scrolling = now - this.scrolledAt < SCROLL_REST
    const first = this.mouse.at === -Infinity
    if (this.card < 0 && now - this.mouse.at > REST_TIME) this.startFromHere()
    Object.assign(this.mouse, { x, y, at: now })
    if (scrolling || first) this.startFromHere()
  }

  private readonly endMove = () => {
    this.moving = false
  }

  private readonly scroll = () => {
    if (Math.abs(window.scrollY - this.scrolledTo) < SCROLL_STEP) return
    this.scrolledTo = window.scrollY
    this.scrolledAt = performance.now()
    this.startFromHere()
  }

  private readonly lift = ({ type, pointerId }: PointerEvent) => {
    if (this.held?.pointerId !== pointerId) return
    this.held = null
    cursorCue.pressed = false
    if (type === 'pointerup') playKey('release', skills[this.card])
  }

  private startFromHere() {
    this.rest.x = this.mouse.x
    this.rest.y = this.mouse.y
  }

  private hasMoved() {
    return Math.hypot(this.mouse.x - this.rest.x, this.mouse.y - this.rest.y) > REST_RADIUS
  }
}
