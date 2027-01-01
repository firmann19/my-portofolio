import { useFrame } from '@react-three/fiber'
import { useState } from 'react'

interface ResolutionGuardProps {
  resolutions: number[]
  onChange: (level: number) => void
}

/** Jaring pengaman untuk perangkat lambat. Tidak melakukan apa pun selama frame rate-nya baik. */
export function ResolutionGuard({ resolutions, onChange }: ResolutionGuardProps) {
  const [judge] = useState(() => new FrameJudge())
  useFrame((_, delta) => {
    // Batas di atas kerapatan layar tidak mengubah apa pun, jadi dilewati.
    let sharpest = 0
    while (sharpest + 1 < resolutions.length && resolutions[sharpest + 1] >= window.devicePixelRatio) sharpest++
    if (judge.update(delta, sharpest, resolutions.length - 1)) onChange(judge.level)
  })
  return null
}

/** Rata-rata waktu frame yang dianggap terlalu lambat (di bawah 45 fps) dan lancar (di atas 57 fps). */
const SLOW_FRAME = 1 / 45
const SMOOTH_FRAME = 1 / 57
/** Jeda lebih lama dari ini berarti tab tersembunyi atau tersendat sekali, bukan perangkat lambat. */
const PAUSE = 0.25
const SETTLE_TIME = 4
const WINDOW_TIME = 1.5

/**
 * Memutuskan tingkat resolusi dari waktu frame. Turun setelah dua jendela berturut-turut lambat.
 * Kalau penurunan itu tidak membantu, bebannya bukan di resolusi: kembali tajam dan berhenti mencoba.
 */
class FrameJudge {
  level = 0
  private settle = SETTLE_TIME
  private elapsed = 0
  private frames = 0
  private slowWindows = 0
  private smoothTime = 0
  /** Rata-rata sebelum resolusi terakhir kali diturunkan. 0: tidak sedang diuji. */
  private before = 0
  private locked = false
  /** Lama harus lancar sebelum berani naik lagi. Berlipat setiap kali kenaikannya gagal. */
  private patience = 10

  /** true kalau `level` berubah. */
  update(delta: number, sharpest: number, lowest: number) {
    if (delta > PAUSE) {
      this.rest(1.5)
      return false
    }
    if (this.settle > 0) {
      this.settle -= delta
      return false
    }
    this.elapsed += delta
    this.frames++
    if (this.elapsed < WINDOW_TIME) return false
    const average = this.elapsed / this.frames
    const time = this.elapsed
    this.elapsed = 0
    this.frames = 0
    return this.locked ? false : this.decide(average, time, Math.max(this.level, sharpest), sharpest, lowest)
  }

  private decide(average: number, time: number, current: number, sharpest: number, lowest: number) {
    if (this.before > 0) {
      const helped = average < this.before * 0.9
      this.before = 0
      if (!helped) {
        this.locked = true
        return this.moveTo(sharpest)
      }
    }
    this.slowWindows = average > SLOW_FRAME ? this.slowWindows + 1 : 0
    this.smoothTime = average < SMOOTH_FRAME ? this.smoothTime + time : 0
    if (this.slowWindows >= 2 && current < lowest) {
      this.before = average
      this.patience *= 2
      return this.moveTo(current + 1)
    }
    if (this.smoothTime >= this.patience && current > sharpest) return this.moveTo(current - 1)
    return false
  }

  private moveTo(level: number) {
    this.level = level
    this.slowWindows = 0
    this.smoothTime = 0
    this.rest(1)
    return true
  }

  private rest(seconds: number) {
    this.settle = Math.max(this.settle, seconds)
    this.elapsed = 0
    this.frames = 0
  }
}
