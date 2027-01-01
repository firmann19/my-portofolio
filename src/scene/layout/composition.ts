import type { SceneScroll } from '@/stores/scene-scroll'
import type { CraftPlace } from '../craft/craft'
import type { FloatHold } from '../figure/motion/stances'
import type { FigurePlace } from '../figure/types'
import type { PanelSize } from '../shared/slab'
import type { StackLayout } from '../skill-stack/layout'

export interface ScreenSize {
  width: number
  height: number
}

/** Tempat satu panel di satu section. */
export interface Home {
  x: number
  y: number
  z: number
  rotationX: number
  rotationY: number
  rotationZ: number
  scale: number
  /** Disimpan di balik Arka dan tidak digambar. */
  parked: boolean
}

/** Benda yang ikut tergulir bersama teks bagiannya, menurut stores/scene-scroll.ts. */
export type ScrollKey = Exclude<keyof SceneScroll, 'footer' | 'projectsShown'>

interface Grip {
  /** Titik di tepi jendela yang digenggam. */
  x: number
  y: number
  from: FloatHold
  /** Klip talinya di tepi yang sama, lebih rendah. null: tanpa tali. */
  clipY: number | null
}

/** Batas untuk mengangkat susunan Contact saat footer naik. Semuanya di z = 0. */
export interface LiftRoom {
  /** Sumbu tegak yang tetap di tempat saat susunannya mengecil. */
  x: number
  /** Tepi atas karya dan telapak kaki Arka saat footer belum terlihat. */
  top: number
  floor: number
  /** Jarak ujung sepatu ke kamera. Karena lebih dekat, ia tampak sedikit lebih rendah dari telapaknya. */
  toe: number
  /** Setinggi apa tepi atas itu boleh naik. */
  limit: number
  /** Arka yang berdiri lebih tinggi dari footer turun ke garisnya. Di HP ia tetap di samping judul. */
  lowers: boolean
}

export interface Composition {
  /** Satuan dunia untuk satu piksel pada z = 0. */
  pixel: number
  /** Panel di susunan ini menempel pada bagian halaman ini. null: diam di layar. */
  panelScroll: ScrollKey | null
  /** Sama, untuk Arka dan bayangannya. */
  figureScroll: ScrollKey | null
  /** Bidang yang terlihat pada z = 0, dalam satuan dunia. */
  view: ScreenSize
  /** Tepi bawah header, dalam satuan dunia. */
  ceiling: number
  panel: PanelSize
  homes: Home[]
  figure: FigurePlace
  ground: { x: number; y: number; width: number } | null
  /** Pegangan Arka pada jendela proyek, pada z = 0. Ikut tergulir bersama figureScroll. */
  grip: Grip | null
  /** Di section keahlian semua panel berbaring sebagai ubin di atas tiga dek ini. */
  stack: StackLayout | null
  /** Bayangan lembut di bawah stack. */
  stackGround: Composition['ground']
  /** Tempat karya di section kontak. */
  craft: CraftPlace | null
  /** null: susunan ini tidak bertemu footer. */
  lift: LiftRoom | null
  /** Titik di halaman yang dilihat Arka saat isinya berganti. */
  reading: { x: number; y: number } | null
  /** Panel yang datang dan menyala berurutan, dari atas ke bawah. */
  showcase: readonly number[]
  /** Cahaya tetap panel itu, 0 sampai 1. */
  restLight: number
}
