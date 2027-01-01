import type { SectionId } from '@/data/portfolio'

type Triple = readonly [number, number, number]

/**
 * Sikap satu lengan, dalam ruang dada. Sumbu x selalu berarti "menjauhi badan", jadi angka yang sama
 * berlaku untuk kedua sisi. y dan z memakai koordinat sikap awal.
 */
export interface ArmStance {
  /** Letak pergelangan. */
  wrist: Triple
  /** Arah sikunya menonjol. */
  elbow: Triple
  /** Arah jari menunjuk. */
  fingers: Triple
  /** Arah telapak menghadap. */
  palm: Triple
  /** Tekukan jari: 0 lurus, 1 menggenggam. */
  curl: number
  /** Tekukan telunjuk; kalau kosong mengikuti jari lain. */
  index?: number
  spread?: number
}

interface BodyStance {
  /** Badan menghadap ke mana, dalam radian; positif ke arah +x. */
  turn: number
  /** Geseran panggul ke kaki tumpuan. */
  lean: number
  hipRoll: number
  chestYaw: number
  /** Positif: membungkuk ke depan. */
  chestPitch: number
  chestRoll: number
  headPitch: number
  headRoll: number
}

/** Letak satu telapak kaki: menjauhi tengah, ke depan, dan putaran keluarnya. */
type FootStance = readonly [out: number, forward: number, yaw: number]

/** Panel tembus pandang yang dipanggil Arka. */
interface PanelStance {
  /** Letak pusat panel dalam ruang Arka. */
  at: Triple
  yaw: number
}

/** Letak satu kaki yang melayang: pergelangannya, tunduk telapaknya, dan putarannya. */
type LooseFoot = readonly [ankle: Triple, pitch: number, yaw: number]

/** Melayang sambil berpegangan pada tepi jendela. */
export interface FloatStance {
  /** Kemiringan seluruh badan: kepala ke arah jendela, kaki menjauh. */
  tilt: number
  /** Titik di tepi jendela yang digenggam, dalam ruang Arka. Badannya berayun di sekitar titik ini. */
  grip: Triple
  /** Dari titik itu ke pergelangannya. */
  wrist: Triple
  /** Arah jari dan telapak yang menggenggam. Tidak ikut berputar bersama badan. */
  fingers: Triple
  palm: Triple
  curl: number
  /** Lengan yang sama sebelum memegang dan setelah melepasnya. Arah sikunya juga berlaku selama memegang. */
  ready: ArmStance
  feet: readonly [screenLeft: LooseFoot, screenRight: LooseFoot]
}

export type FloatHold = 'side' | 'over'

interface Stance {
  body: BodyStance
  /** Lengan di sisi -x (kiri layar), lalu di sisi +x. */
  arms: readonly [screenLeft: ArmStance, screenRight: ArmStance]
  feet: readonly [screenLeft: FootStance, screenRight: FootStance]
  /** Lengan saat isi halaman berganti. null: tetap seperti biasa. */
  present?: readonly [screenLeft: ArmStance | null, screenRight: ArmStance | null]
  /** Kalau ada, Arka tidak menapak di section ini: `side` di samping jendela, `over` melongok dari atasnya. */
  float?: Record<FloatHold, FloatStance>
}

const RELAXED: ArmStance = {
  wrist: [0.525, 0.01, 0.08],
  elbow: [0.15, 0, -1],
  fingers: [0, -1, 0.14],
  palm: [-1, 0, -0.35],
  curl: 0.34,
  index: 0.24,
}
/** Tangan bertumpu di sabuk, di depan pinggul, supaya selalu terlihat utuh. */
const HIP: ArmStance = {
  wrist: [0.455, 0.27, 0.16],
  elbow: [0.28, 0, -1],
  fingers: [-0.5, -0.5, 0.7],
  palm: [-0.75, 0.1, -0.7],
  curl: 0.3,
}
/** Tangan terbuka setinggi pinggang, telapak ke atas. */
const OFFER: ArmStance = {
  wrist: [0.45, 0.37, 0.42],
  elbow: [0.15, -0.7, -0.8],
  fingers: [0.16, 0.1, 1],
  palm: [-0.2, 1, 0.1],
  curl: 0.16,
  spread: 0.5,
}
/** Telapak terbuka setinggi bahu, tempat karya di atasnya disangga. */
const HOLD: ArmStance = {
  wrist: [0.72, 0.74, 0.32],
  elbow: [0.5, -0.9, -0.2],
  fingers: [0.6, 0.12, 0.75],
  palm: [-0.05, 1, 0.05],
  curl: 0.16,
  spread: 0.5,
}

const CONTRAPPOSTO = {
  body: { turn: -0.24, lean: 0.045, hipRoll: 0.035, chestYaw: 0.05, chestPitch: -0.01, chestRoll: -0.03, headPitch: 0, headRoll: 0 },
  feet: [
    [0.215, 0.055, 0.34],
    [0.14, -0.025, 0.14],
  ],
} as const satisfies Pick<Stance, 'body' | 'feet'>

const UPRIGHT = {
  body: { turn: 0, lean: 0, hipRoll: 0, chestYaw: 0, chestPitch: -0.025, chestRoll: 0, headPitch: -0.03, headRoll: 0 },
  feet: [
    [0.178, 0, 0.18],
    [0.178, 0, 0.18],
  ],
} as const satisfies Pick<Stance, 'body' | 'feet'>

const LOOSE_FEET = [
  [[-0.17, -1.36, -0.16], 0.55, -0.2],
  [[0.17, -1.22, -0.36], 0.75, 0.1],
] as const satisfies FloatStance['feet']

const BESIDE_WINDOW: FloatStance = {
  tilt: 0.3,
  grip: [-1.06, 1.02, 0.44],
  wrist: [0.105, -0.065, 0],
  fingers: [-0.92, 0.38, 0.02],
  palm: [0, 0.05, -1],
  curl: 0.52,
  ready: { wrist: [0.86, 0.98, 0.42], elbow: [-0.12, -0.85, -0.5], fingers: [0.9, 0.4, 0.2], palm: [0, 0, -1], curl: 0.3 },
  feet: LOOSE_FEET,
}
/** Untuk HP: jendelanya selebar layar, jadi Arka melongok dari balik tepi atasnya dan tangannya bertumpu di sana. */
const OVER_WINDOW: FloatStance = {
  tilt: 0.1,
  grip: [-0.13, 0.42, 0.5],
  wrist: [-0.09, 0.075, 0],
  fingers: [0.98, -0.06, 0.15],
  palm: [0, -1, -0.12],
  curl: 0.2,
  ready: { wrist: [0.48, 0.3, 0.34], elbow: [1, 0.1, -0.35], fingers: [-0.3, -0.5, 0.8], palm: [-0.6, -0.8, 0], curl: 0.3 },
  feet: LOOSE_FEET,
}

export const STANCES: Record<SectionId, Stance> = {
  hero: { ...CONTRAPPOSTO, arms: [RELAXED, HIP] },
  skills: { ...UPRIGHT, arms: [{ ...OFFER, wrist: [0.5, 0.33, 0.38], fingers: [0.35, 0.05, 0.94] }, HIP] },
  projects: {
    body: { turn: -0.5, lean: 0, hipRoll: 0.05, chestYaw: 0.02, chestPitch: 0.06, chestRoll: -0.05, headPitch: 0, headRoll: -0.14 },
    feet: UPRIGHT.feet,
    arms: [
      BESIDE_WINDOW.ready,
      { wrist: [0.52, 0.36, 0.42], elbow: [0.25, -0.4, -0.9], fingers: [0.1, -0.7, 0.7], palm: [-0.85, -0.3, -0.35], curl: 0.4, spread: 0.3 },
    ],
    float: { side: BESIDE_WINDOW, over: OVER_WINDOW },
  },
  experience: {
    ...UPRIGHT,
    arms: [HIP, RELAXED],
    // Tangan terbuka ke arah panel, tetapi tidak melewati bahu supaya tidak menutupi panelnya.
    present: [null, { ...OFFER, wrist: [0.42, 0.34, 0.43], fingers: [0.2, 0.06, 0.96] }],
  },
  contact: {
    body: { turn: -0.22, lean: 0.035, hipRoll: 0.02, chestYaw: -0.04, chestPitch: 0.06, chestRoll: -0.02, headPitch: 0.05, headRoll: -0.05 },
    feet: [
      [0.195, 0.07, 0.28],
      [0.145, -0.03, 0.14],
    ],
    arms: [HOLD, RELAXED],
    present: [{ ...HOLD, wrist: [0.66, 0.9, 0.32] }, null],
  },
}

/** Gerakan kecil di sela-sela diam. Bagian yang tidak disebut tetap mengikuti sikap section-nya. */
export interface Habit {
  duration: number
  arms: readonly [ArmStance | null, ArmStance | null]
  panel?: PanelStance
  /** Pandangan ke samping: yaw dan pitch. */
  gaze?: readonly [number, number]
}

/** Mengetik di terminal lengannya. */
const CUFF: Habit = {
  duration: 3.6,
  arms: [
    { wrist: [-0.06, 0.5, 0.5], elbow: [1, -0.2, -0.3], fingers: [-0.95, -0.25, -0.1], palm: [0, -0.7, -0.7], curl: 0.62, index: 0.12 },
    { wrist: [0.06, 0.3, 0.46], elbow: [1, -0.5, -0.4], fingers: [-0.95, 0.05, 0.25], palm: [-0.2, -0.2, -0.95], curl: 0.4 },
  ],
  gaze: [0.12, 0.3],
}
const CALL_PANEL: Habit = {
  duration: 5.2,
  arms: [OFFER, null],
  panel: { at: [-0.4, 0.76, 0.52], yaw: 0.24 },
  gaze: [-0.42, 0.2],
}
const LOOK_LEFT: Habit = { duration: 2.6, arms: [null, null], gaze: [-0.55, 0.02] }
const LOOK_RIGHT: Habit = { duration: 2.2, arms: [null, null], gaze: [0.45, -0.05] }

export const HABITS: Record<SectionId, readonly Habit[]> = {
  hero: [CUFF, LOOK_LEFT, CALL_PANEL, LOOK_RIGHT],
  skills: [LOOK_LEFT, CUFF, LOOK_RIGHT],
  projects: [LOOK_RIGHT, LOOK_LEFT],
  experience: [LOOK_RIGHT, CUFF, LOOK_LEFT],
  // Tangan kirinya menyangga karya, jadi hanya kepalanya yang bergerak.
  contact: [LOOK_LEFT, LOOK_RIGHT],
}
