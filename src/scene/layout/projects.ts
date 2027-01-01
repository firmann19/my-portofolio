import { MathUtils } from 'three'
import { skills } from '@/data/portfolio'
import { reachOf, rimBetween } from '../figure/motion/reach'
import { STANCES } from '../figure/motion/stances'
import { CAMERA_DISTANCE } from '../shared/camera'
import { FIGURE_HEIGHT, indexesOf, PANEL, PANEL_GAP, PANEL_MAX, PANEL_SHARE, parkAll, place } from './arrange'

/** Bagian kolom halaman yang dipakai jendela proyek; sisanya untuk Arka. Samakan dengan projects.tsx. */
export const projectWindowShare = (screenWidth: number) => (screenWidth < 1024 ? 3 / 4 : 2 / 3)
const WINDOW_GAP = 16

/** Tepi kanan jendela proyek dalam satuan dunia, dan bagiannya yang dekat dengan tombol. */
interface ProjectEdge {
  x: number
  top: number
  bottom: number
  busy: readonly (readonly [bottom: number, top: number])[]
}

/** Keahlian yang dipakai semua proyek, menurut id di data/portfolio.ts. */
const PROJECT_SKILL_IDS = ['nextjs', 'react', 'tailwind']

/** Id yang hilang diganti keahlian frontend lain, supaya susunannya tetap utuh. */
export function projectSkills(projectIndex: number) {
  const found = PROJECT_SKILL_IDS.map((id) => skills.findIndex((skill) => skill.id === id)).filter((index) => index >= 0)
  const spare = indexesOf('frontend').filter((index) => !found.includes(index))
  const shown = [...found, ...spare].slice(0, PROJECT_SKILL_IDS.length)
  // Tiap proyek memutar urutannya, jadi panelnya bertukar tempat di sepanjang busur.
  return shown.map((_, row) => shown[(row + projectIndex) % shown.length])
}

/** Letak panel di busurnya: seberapa jauh ke tepi luar, kedalaman, dan miringnya. */
const ORBIT = [
  { out: 0.3, z: -0.3, roll: 0.06 },
  { out: 0.95, z: 0.22, roll: -0.045 },
  { out: 0.6, z: -0.08, roll: 0.05 },
  { out: 1, z: 0.12, roll: -0.055 },
  { out: 0.45, z: -0.2, roll: 0.04 },
]
/** Di kolom sesempit ini, dalam piksel, panelnya memakai bagian yang lebih besar dan Arka menggantung di bawahnya. */
const NARROW = { width: 200, share: 0.78 }
/** Jarak antar panel, dari lebar panelnya. Banyak panel berarti lebih rapat, supaya busurnya tetap di samping jendela. */
const ORBIT_STEP = { max: 0.78, min: 0.6 }

/**
 * Arka melayang sambil berpegangan pada tepi kanan jendela, dan panel stack mengelilingi sisi luarnya.
 * Dicoba beberapa tempat pegangan; yang dipakai adalah yang memberi Arka ruang paling besar tanpa menutupi panel
 * atau tombol di tepi jendela. Semua ukuran di bawah ini dalam satuan dunia.
 */
export function floatBeside(edge: ProjectEdge, limit: { right: number; figure: number; top: number; bottom: number }, showcase: readonly number[], pixel: number) {
  const reach = reachOf('projects')
  const [gripX, gripY, gripZ] = STANCES.projects.float!.side.grip
  const width = limit.right - edge.x
  const gap = MathUtils.clamp(width * PANEL_GAP.share, PANEL_GAP.min * pixel, PANEL_GAP.max * pixel)
  const share = width < NARROW.width * pixel ? NARROW.share : PANEL_SHARE.projects
  const panel = Math.min((width - WINDOW_GAP * pixel) * share, PANEL_MAX)
  const half = (panel * PANEL.height) / 2 + 0.05 * panel
  const top = Math.min(limit.top, edge.top) - half
  const room = (top - Math.max(limit.bottom, edge.bottom) - half) / Math.max(showcase.length - 1, 1)
  const step = MathUtils.clamp(room, ORBIT_STEP.min * panel, ORBIT_STEP.max * panel)
  const rows = showcase.map((_, row) => top - row * step)
  // Miringnya membuat panel sedikit lebih lebar.
  const slotLeft = limit.right - 1.03 * panel
  const widest = rimBetween(reach, reach.bottom, reach.top)

  /** Tepi kiri tempat yang tersisa untuk panel di satu baris, kalau Arka sebesar `scale` dan berpegangan di `grip`. */
  const rimAt = (y: number, grip: number, scale: number) => {
    const local = (height: number) => (height - grip) / scale + gripY
    return edge.x + (rimBetween(reach, local(y - half - gap), local(y + half + gap)) - gripX) * scale + gap
  }
  const fits = (grip: number, scale: number) =>
    grip + (reach.top - gripY) * scale <= limit.top &&
    grip + (reach.bottom - gripY) * scale >= limit.bottom &&
    edge.x + (widest - gripX) * scale <= limit.figure &&
    rows.every((y) => rimAt(y, grip, scale) <= slotLeft)

  let best = { scale: 0, grip: edge.top }
  for (let share = 0.1; share < 0.7; share += 0.02) {
    const grip = MathUtils.lerp(edge.top, edge.bottom, share)
    let low = 0
    let high = (limit.top - limit.bottom) / FIGURE_HEIGHT
    for (let round = 0; round < 12; round++) {
      const middle = (low + high) / 2
      if (fits(grip, middle)) low = middle
      else high = middle
    }
    const hand = 0.16 * low
    if (edge.busy.some(([from, to]) => grip - hand < to && grip + hand > from)) continue
    // Tempat yang lebih rendah hanya dipilih kalau Arka jadi jelas lebih besar.
    if (low > best.scale * 1.02) best = { scale: low, grip }
  }

  const { scale, grip } = best
  // Tangannya tepat di bidang z = 0, jadi letaknya di layar sama persis dengan tepi jendela.
  const figure = { x: edge.x - gripX * scale, y: grip - gripY * scale, z: -gripZ * scale, scale }
  const homes = parkAll(figure)
  showcase.forEach((index, row) => {
    const { out, z, roll } = ORBIT[row % ORBIT.length]
    const left = MathUtils.lerp(Math.max(rimAt(rows[row], grip, scale), edge.x + gap), slotLeft, out)
    const near = 1 - z / CAMERA_DISTANCE
    place(homes, index, panel * near, { x: (left + panel / 2) * near, y: rows[row] * near, z, rotationY: -0.2, rotationZ: roll })
  })
  const clipY = Math.max(grip - 1.15 * scale, edge.bottom + 0.2 * scale)
  return { homes, figure, ground: null, grip: { x: edge.x, y: grip, from: 'side' as const, clipY } }
}

/** Puncak helmnya dan tepi kanannya saat melongok, dalam satuan Arka. */
const PEEK = { top: 1.7, right: 0.64 }

/** Di HP Arka melongok dari balik tepi atas jendela, di kanan judul. */
export function overWindow(edge: number, ceiling: number, right: number) {
  const [gripX, gripY, gripZ] = STANCES.projects.float!.over.grip
  const scale = (ceiling - edge) / (PEEK.top - gripY)
  const figure = { x: right - PEEK.right * scale, y: edge - gripY * scale, z: -gripZ * scale, scale }
  return { figure, grip: { x: figure.x + gripX * scale, y: edge, from: 'over' as const, clipY: null } }
}
