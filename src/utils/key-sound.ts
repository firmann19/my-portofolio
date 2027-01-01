import { skills, type Skill, type SkillLayer } from '@/data/portfolio'

/** touch: mouse menyentuh kartu. press dan release: kartunya ditekan dan dilepas. */
type Stroke = 'touch' | 'press' | 'release'

interface Material {
  /** Nada terendah lapisan ini, sebagai urutan di tangga nada. */
  note: number
  /** Getaran bahannya: kelipatan nada dasar, kerasnya, dan lama redamnya dalam detik. */
  modes: readonly (readonly [ratio: number, amount: number, decay: number])[]
  /** Bunyi sentuhannya: desis singkat yang makin gelap kalau batasnya (Hz) makin rendah. */
  noise: number
  cutoff: number
  /** Nada badan kartunya saat ditekan sampai dasar, dalam Hz. */
  body: number
  /** Penyeimbang, supaya ketiga bahan terdengar sama keras. */
  level: number
}

const MATERIALS: Record<SkillLayer, Material> = {
  // Kaca tipis.
  frontend: { note: 6, modes: [[1, 0.75, 0.015], [2.76, 0.7, 0.01], [5.4, 0.35, 0.005]], noise: 0.7, cutoff: 7000, body: 190, level: 1 },
  // Aluminium.
  backend: { note: 3, modes: [[1, 0.75, 0.017], [1.83, 0.75, 0.013], [3.2, 0.5, 0.008], [4.6, 0.3, 0.005]], noise: 0.7, cutoff: 5000, body: 160, level: 1.1 },
  // Batu.
  database: { note: 0, modes: [[1, 0.85, 0.015], [2.1, 0.85, 0.01], [3.7, 0.55, 0.006]], noise: 1, cutoff: 3000, body: 130, level: 1.3 },
}

/** `level` adalah puncak gelombangnya, 1 untuk yang paling keras yang bisa diputar. `length` dalam detik. */
const STROKES: Record<Stroke, { level: number; length: number; decay: number; pitch: number; noise: number; body: number }> = {
  touch: { level: 0.1, length: 0.06, decay: 0.7, pitch: 1, noise: 0.9, body: 0 },
  press: { level: 0.2, length: 0.13, decay: 1.1, pitch: 1, noise: 1.1, body: 0.9 },
  release: { level: 0.12, length: 0.06, decay: 0.6, pitch: 1.125, noise: 1.3, body: 0.15 },
}

/** Pentatonik mayor dari D4: nada mana pun yang berurutan tetap enak didengar. */
const SCALE = [0, 2, 4, 7, 9]
const ROOT = 293.66
/** Awal dan akhir gelombang dihaluskan selama ini, dalam detik, supaya tidak ada bunyi klik. */
const FADE_IN = 0.0012
const FADE_OUT = 0.02
/** Badan kartu berbunyi sedikit setelah permukaannya, seperti tombol yang sampai di dasar. */
const BODY_DELAY = 0.006

/** Jarak tekan dan lepas pada ketukan jari, dalam detik. */
const TAP_TIME = 0.07
/** Bunyi yang terlambat lebih dari ini, dalam ms, tidak diputar lagi. */
const TOO_LATE = 150
/** Setelah diam selama ini, dalam ms, keluaran suaranya dimatikan dulu supaya hemat baterai. */
const IDLE_TIME = 30_000

/** Gelombang satu sentuhan, dihitung dari nol. Tidak ada rekaman yang dipakai. */
export function createKeyWave(stroke: Stroke, skill: Skill, sampleRate: number): Float32Array<ArrayBuffer> {
  const { note, modes, noise, cutoff, body, level } = MATERIALS[skill.layer]
  const style = STROKES[stroke]
  const step = note + skills.filter(({ layer }) => layer === skill.layer).findIndex(({ id }) => id === skill.id)
  const pitch = ROOT * 2 ** (Math.floor(step / SCALE.length) + SCALE[step % SCALE.length] / 12) * style.pitch

  const wave = new Float32Array(Math.round(style.length * sampleRate))
  const smoothing = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate)
  let seed = 1 + step
  let soft = 0
  let peak = 0
  for (let i = 0; i < wave.length; i++) {
    const time = i / sampleRate
    let value = 0
    for (const [ratio, amount, decay] of modes) {
      value += amount * Math.exp(-time / (decay * style.decay)) * Math.sin(2 * Math.PI * pitch * ratio * time)
    }
    seed = (seed * 16807) % 2147483647
    soft += (seed / 1073741823.5 - 1 - soft) * smoothing
    value += noise * style.noise * Math.exp(-time / 0.004) * soft
    const late = time - BODY_DELAY
    if (late > 0) {
      // Nadanya turun sedikit, seperti benda yang membentur alas.
      const swing = 2 * Math.PI * body * (late + 0.006 * (1 - Math.exp(-late / 0.01)))
      value += style.body * Math.exp(-late / 0.024) * Math.sin(swing)
    }
    value *= ease(time / FADE_IN) * ease((wave.length - 1 - i) / (FADE_OUT * sampleRate))
    wave[i] = value
    peak = Math.max(peak, Math.abs(value))
  }
  const gain = (style.level * level) / peak
  return wave.map((value) => value * gain)
}

const ease = (share: number) => (share >= 1 ? 1 : (1 - Math.cos(Math.PI * share)) / 2)

let context: AudioContext | null = null
let broken = false
let idle: number | undefined
/** Permintaan terakhir. Yang menunggu keluaran suara menyala hanya diputar kalau tidak ada yang lebih baru. */
let request = 0
const buffers = new Map<string, AudioBuffer>()

/**
 * Menyalakan keluaran suara. Browser baru mengizinkannya setelah klik, ketukan, atau tombol keyboard;
 * sebelum itu hasilnya null dan tidak ada yang dicoba, jadi konsolnya tetap bersih.
 */
function wake(): AudioContext | null {
  if (broken || (!context && navigator.userActivation?.isActive === false)) return null
  try {
    if (!context) {
      context = new AudioContext({ latencyHint: 'interactive' })
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) rest()
      })
    }
    if (context.state !== 'running') context.resume().catch(() => {})
    window.clearTimeout(idle)
    idle = window.setTimeout(rest, IDLE_TIME)
    return context
  } catch {
    broken = true
    return null
  }
}

function rest() {
  window.clearTimeout(idle)
  context?.suspend().catch(() => {})
}

/** Dipasang selama ada kartu yang bisa disentuh, supaya klik pertama di mana pun sudah menyalakan suaranya. */
export function listenForFirstGesture() {
  const events = ['pointerdown', 'pointerup', 'keydown'] as const
  for (const type of events) window.addEventListener(type, wake, { capture: true, passive: true })
  return () => {
    for (const type of events) window.removeEventListener(type, wake, { capture: true })
  }
}

/** Membunyikan satu kartu; 'tap' adalah tekan lalu lepas, untuk ketukan jari dan Enter. Kalau suara tidak tersedia atau belum diizinkan, tidak terjadi apa-apa. */
export function playKey(stroke: Stroke | 'tap', skill: Skill) {
  const output = wake()
  if (!output) return
  const start = () => {
    if (stroke !== 'tap') return sound(output, stroke, skill, 0)
    sound(output, 'press', skill, 0)
    sound(output, 'release', skill, TAP_TIME)
  }
  const ticket = ++request
  if (output.state === 'running') return start()
  const asked = performance.now()
  output.resume().then(
    () => {
      if (ticket === request && performance.now() - asked < TOO_LATE) start()
    },
    () => {},
  )
}

function sound(output: AudioContext, stroke: Stroke, skill: Skill, delay: number) {
  const key = `${stroke}-${skill.id}`
  let buffer = buffers.get(key)
  if (!buffer) {
    const wave = createKeyWave(stroke, skill, output.sampleRate)
    buffer = output.createBuffer(1, wave.length, output.sampleRate)
    buffer.copyToChannel(wave, 0)
    buffers.set(key, buffer)
  }
  const source = output.createBufferSource()
  source.buffer = buffer
  // Beda tipis di tiap sentuhan, supaya tidak terdengar seperti rekaman yang diulang.
  source.playbackRate.value = 0.99 + Math.random() * 0.02
  source.connect(output.destination)
  source.start(output.currentTime + delay)
}
