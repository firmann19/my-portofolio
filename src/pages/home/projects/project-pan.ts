type PanStatus = 'top' | 'running' | 'paused' | 'end'

/** Waktu untuk melewati satu tinggi bingkai, lalu batas terpendek dan terpanjangnya, dalam ms. */
const VIEW_TIME = 2200
const MIN_TIME = 2500
const MAX_TIME = 9000
const RETURN_TIME = 600
/** Hampir rata, hanya awal dan akhirnya yang halus. */
const PAN_EASING = 'cubic-bezier(0.25, 0.1, 0.75, 0.9)'
/** Selisih di bawah ini, dalam px, dianggap sudah sampai. */
const TOLERANCE = 2

/**
 * Menggeser gambar panjang di dalam bingkainya. Hanya transform yang dianimasikan, jadi posisi gulir
 * halaman tidak tersentuh. Posisi disimpan sebagai persen tinggi gambar supaya tetap pas saat ukuran
 * jendela berubah.
 */
export class ProjectPan {
  status: PanStatus = 'top'
  private animation: Animation | null = null
  private readonly image: HTMLImageElement
  private readonly frame: HTMLElement

  constructor(image: HTMLImageElement, frame: HTMLElement) {
    this.image = image
    this.frame = frame
  }

  /** Bagian gambar yang tersembunyi di bawah bingkai, dalam px. */
  private get distance() {
    return Math.max(0, this.image.offsetHeight - this.frame.clientHeight)
  }

  get position() {
    return -new DOMMatrixReadOnly(getComputedStyle(this.image).transform).m42
  }

  /** Lanjut ke bawah dari posisi sekarang, dengan laju yang sama. */
  start() {
    const { distance, position } = this
    if (this.status === 'running' || distance <= TOLERANCE) return
    if (distance - position <= TOLERANCE) {
      this.status = 'end'
      return
    }
    const full = Math.min(MAX_TIME, Math.max(MIN_TIME, (distance / this.frame.clientHeight) * VIEW_TIME))
    this.moveTo(distance, (full * (distance - position)) / distance, PAN_EASING, 'end')
    this.status = 'running'
  }

  /** Berhenti di tempat. */
  pause() {
    if (!this.animation) return
    this.place(this.position)
    this.status = 'paused'
  }

  /** Kembali ke atas. */
  home(animated: boolean) {
    if (animated && this.position > TOLERANCE) this.moveTo(0, RETURN_TIME, 'ease-in-out', 'top')
    else this.place(0)
    this.status = 'top'
  }

  /** Untuk reduced motion: pindah satu tampilan tanpa animasi, dengan sedikit tumpang tindih. */
  step() {
    const target = Math.min(this.distance, this.position + this.frame.clientHeight * 0.9)
    this.place(target)
    this.status = this.distance - target <= TOLERANCE ? 'end' : 'paused'
  }

  dispose() {
    this.animation?.cancel()
    this.animation = null
  }

  private place(position: number) {
    this.dispose()
    this.image.style.transform = this.transformAt(position)
  }

  private moveTo(position: number, duration: number, easing: string, arrived: PanStatus) {
    const from = this.transformAt(this.position)
    this.place(position)
    const animation = this.image.animate([{ transform: from }, { transform: this.transformAt(position) }], {
      duration,
      easing,
    })
    this.animation = animation
    animation.onfinish = () => {
      this.animation = null
      this.status = arrived
    }
  }

  private transformAt(position: number) {
    return `translate3d(0, ${(-position / this.image.offsetHeight) * 100}%, 0)`
  }
}
