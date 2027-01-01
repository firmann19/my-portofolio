import { Euler, MathUtils, Vector3 } from 'three'
import { skills, type SectionId, type SkillLayer } from '@/data/portfolio'
import { reachOf } from '../figure/motion/reach'
import type { FigurePlace } from '../figure/types'
import { CAMERA_DISTANCE } from '../shared/camera'
import type { PanelSize } from '../shared/slab'
import type { Composition, Home } from './composition'

export const HEADER_PIXELS = 64

/** Ukuran Arka sebelum diskalakan, lihat FigureProps. Lebarnya berbeda di tiap section, lihat figureEdges. */
export const FIGURE_HEIGHT = 3.2
const SHADOW_WIDTH = 1.875
/** Jarak yang terlihat antara Arka, dalam sikap terlebarnya, dan panel di sampingnya. Dalam piksel. */
export const PANEL_GAP = { min: 18, max: 22, share: 0.05 }
/** Lebar panel dari lebar bingkainya. Panel tidak mengalah: kalau ruangnya kurang, Arka yang sedikit mengecil. */
export const PANEL_SHARE = { hero: 0.235, heroMobile: 0.262, projects: 0.35, experience: 0.35 }
export const PANEL_MAX = 1.05

/** Satu bentuk ramping untuk semua panel. Lebarnya selalu 1; ukuran akhirnya datang dari Home.scale. */
export const PANEL: PanelSize = { width: 1, height: 0.42, depth: 0.05 }

/** Kotak dalam satuan dunia pada z = 0. */
export interface Frame {
  left: number
  right: number
  top: number
  bottom: number
}

interface Edges {
  left: number
  right: number
}

export type Layout = Pick<Composition, 'homes' | 'figure' | 'ground'>

export const indexesOf = (layer: SkillLayer) => skills.flatMap((skill, index) => (skill.layer === layer ? [index] : []))

/** Semua panel tersimpan di balik Arka; tiap susunan lalu mengeluarkan yang ditampilkannya. */
export function parkAll({ x, y, z, scale }: FigurePlace): Home[] {
  return skills.map(() => ({
    x,
    y: y + 0.3 * scale,
    z: z - 0.7,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    scale: 0.3,
    parked: true,
  }))
}

interface PanelSpot {
  x: number
  y: number
  z?: number
  rotationY?: number
  rotationZ?: number
}

export function place(homes: Home[], index: number | undefined, scale: number, { x, y, z = 0, rotationY = 0, rotationZ = 0 }: PanelSpot) {
  if (index === undefined) return
  homes[index] = { x, y, z, rotationX: 0, rotationY, rotationZ, scale, parked: false }
}

/**
 * Satu kolom panel di samping Arka, melengkung seperti dinding ruang kerja yang mengelilinginya.
 * `side`: -1 di kiri, 1 di kanan. `bow`: seberapa jauh panel tengah menjauh dari Arka.
 */
function placeColumn(
  homes: Home[],
  items: number[],
  { x, y, step, scale, side, bow, turn }: {
    x: number
    y: number
    step: number
    scale: number
    side: -1 | 1
    bow: number
    turn: number
  },
) {
  const middle = (items.length - 1) / 2
  items.forEach((index, row) => {
    const share = middle > 0 ? (row - middle) / middle : 0
    place(homes, index, scale, {
      x: x - side * bow * share * share,
      y: y - (row - middle) * step,
      z: 0.12,
      rotationY: -side * turn,
    })
  })
}

/** Tepi kiri dan kanan Arka yang terlihat di layar, dalam sikap terlebarnya di section itu. */
function figureEdges(section: SectionId, { x, z, scale }: FigurePlace): Edges {
  const reach = reachOf(section)
  const seen = ([aside, ahead]: readonly [number, number]) =>
    ((x + aside * scale) * CAMERA_DISTANCE) / (CAMERA_DISTANCE - z - ahead * scale)
  return { left: Math.min(...reach.left.map(seen)), right: Math.max(...reach.right.map(seen)) }
}

const corner = new Vector3()
const rotation = new Euler()

/** Sama, untuk panel yang terlihat, termasuk perspektif dan putarannya. */
function panelEdges(homes: readonly Home[]): Edges {
  let left = Infinity
  let right = -Infinity
  for (const home of homes) {
    if (home.parked) continue
    rotation.set(home.rotationX, home.rotationY, home.rotationZ)
    for (let i = 0; i < 8; i++) {
      corner
        .set(((i & 1) - 0.5) * PANEL.width, (((i >> 1) & 1) - 0.5) * PANEL.height, ((i >> 2) - 0.5) * PANEL.depth)
        .multiplyScalar(home.scale)
        .applyEuler(rotation)
      const zoom = CAMERA_DISTANCE / (CAMERA_DISTANCE - home.z - corner.z)
      left = Math.min(left, (home.x + corner.x) * zoom)
      right = Math.max(right, (home.x + corner.x) * zoom)
    }
  }
  return { left, right }
}

/**
 * Satu kolom panel yang tepi luarnya menempel di `outer` dan yang terlihat selebar `room`.
 * Letak dan ukurannya dihaluskan beberapa kali, karena perspektif dan putaran mengubah tepinya.
 */
export function fitColumn(
  homes: Home[],
  items: number[],
  { outer, room, step, ...spot }: {
    outer: number
    room: number
    y: number
    /** Jarak antar panel, dari ukuran panelnya. */
    step: (scale: number) => number
    side: -1 | 1
    bow: number
    turn: number
  },
): Edges {
  let scale = room
  let x = outer - (spot.side * room) / 2
  let edges: Edges = { left: 0, right: 0 }
  for (let round = 0; round < 4; round++) {
    placeColumn(homes, items, { ...spot, x, scale, step: step(scale) })
    edges = panelEdges(items.map((index) => homes[index]))
    if (round === 3) break
    scale *= room / (edges.right - edges.left)
    x += outer - (spot.side === 1 ? edges.right : edges.left)
  }
  return edges
}

/** Menggeser Arka sampai tepi yang diukur `offset` tepat di tempatnya. */
export function slideFigure(section: SectionId, figure: FigurePlace, offset: (edges: Edges) => number) {
  for (let round = 0; round < 3; round++) figure.x += offset(figureEdges(section, figure))
}

export const panelGap = ({ left, right }: Frame, pixel: number) =>
  MathUtils.clamp((right - left) * PANEL_GAP.share, PANEL_GAP.min * pixel, PANEL_GAP.max * pixel)

/** Lebar Arka yang terlihat pada skala 1. */
export function figureSpan(section: SectionId, x: number) {
  const { left, right } = figureEdges(section, { x, y: 0, z: 0, scale: 1 })
  return right - left
}

export const floorAt = ({ x, y, scale }: FigurePlace) => ({ x, y: y - (FIGURE_HEIGHT / 2) * scale, width: SHADOW_WIDTH * scale })
