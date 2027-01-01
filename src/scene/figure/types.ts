import type { Vector3 } from 'three'
import type { FloatHold } from './motion/stances'

/**
 * poke: Arka diklik. pick: satu skill dipilih. grab: panel sedang diseret. throw: panel dilepas saat bergerak.
 * present: isi halaman yang dibaca berganti. nod: satu anggukan kecil untuk pesan yang sudah terkirim.
 */
export type FigureReactionKind = 'poke' | 'pick' | 'grab' | 'throw' | 'present' | 'nod'

export interface FigureReaction {
  kind: FigureReactionKind
  /** Bertambah setiap kejadian, supaya reaksi yang sama bisa terpicu berulang. */
  count: number
}

/** here: utuh. leaving: terurai menjadi piksel dan simbol kode. away: hilang. returning: tersusun lagi. */
type VanishPhase = 'here' | 'leaving' | 'away' | 'returning'

/** Ditulis adegan, dibaca Arka di useFrame. */
export interface VanishState {
  phase: VanishPhase
  /** 0: utuh. 1: hilang seluruhnya. */
  amount: number
}

/** Pegangan Arka pada jendela proyek, dibaca dan ditulis di useFrame. */
export interface Hold {
  /** Titik dunia yang digenggam dan klip talinya, dihitung sebelum Arka bergerak. */
  readonly grip: Vector3
  readonly clip: Vector3
  /** Ada jendela yang bisa dipegang. */
  ready: boolean
  /** Dari samping jendela, atau dari atasnya di HP. */
  from: FloatHold
  /** Talinya terpasang di jendela. */
  tied: boolean
  /** Ditulis Arka: 0 lepas, 1 menggenggam. */
  amount: number
}

/** Letak Arka di dunia dan skalanya. */
export interface FigurePlace {
  x: number
  y: number
  z: number
  scale: number
}
