/** Lama Arka memandang halaman setelah isinya berganti, dalam detik. */
const GLANCE_TIME = 2.2
/** Jeda antar panel saat menyala, lalu saat padam. */
const RISE_GAP = 0.24
const FADE_GAP = 0.16
/** Lama semua panel menyala bersama sebelum yang pertama meredup. */
const HOLD_TIME = 0.9
const FIRST_LIGHT = 0.2

/**
 * Isyarat saat proyek atau pekerjaan yang dibaca berganti: pandangan Arka dan cahaya panel yang berurutan.
 * Tidak pernah mengantre: isyarat baru memperpanjang atau menggantikan yang sedang berjalan.
 */
export class ChangeCue {
  private glanceLeft = 0
  private age = Infinity
  private firstLight = FIRST_LIGHT
  private allLit = 0
  private riseGap = RISE_GAP

  glance(time = GLANCE_TIME) {
    this.glanceLeft = time
  }

  /** Nyalakan `count` panel satu per satu dari awal, mulai setelah `delay` detik dengan jeda `gap`. */
  light(count: number, delay = FIRST_LIGHT, gap = RISE_GAP) {
    this.age = 0
    this.firstLight = delay
    this.riseGap = gap
    this.allLit = delay + gap * count
  }

  /** Seperti light(), tetapi panel yang masih menyala dibiarkan menyala lebih lama. */
  keepLit(count: number) {
    if (this.age >= this.allLit + HOLD_TIME) this.light(count)
    else this.age = Math.min(this.age, this.allLit)
  }

  stop() {
    this.glanceLeft = 0
    this.age = Infinity
  }

  advance(delta: number) {
    this.glanceLeft = Math.max(this.glanceLeft - delta, 0)
    this.age += delta
  }

  get glancing() {
    return this.glanceLeft > 0
  }

  /** Apakah panel di urutan ini sedang menyala. Urutan -1 berarti tidak ikut. */
  isLit(rank: number) {
    return (
      rank >= 0 &&
      this.age >= this.firstLight + rank * this.riseGap &&
      this.age < this.allLit + HOLD_TIME + rank * FADE_GAP
    )
  }
}
