import { MathUtils } from 'three'
import { experiences, skills } from '@/data/portfolio'
import {
  FIGURE_HEIGHT,
  figureSpan,
  fitColumn,
  floorAt,
  PANEL_MAX,
  PANEL_SHARE,
  panelGap,
  parkAll,
  slideFigure,
  type Frame,
  type Layout,
} from './arrange'

/** Pengalaman kerja memakai 55% kolom halaman; adegan mulai sesudahnya. Samakan dengan experience.tsx. */
export const EXPERIENCE_SHARE = 0.55
export const EXPERIENCE_GAP = 22
const JOB_PANELS_MAX = 6

/** Panel stack satu pekerjaan. Nama yang tidak punya panel dilewati, begitu juga nomor di luar daftar. */
export function jobSkills(jobIndex: number) {
  const stack = experiences[MathUtils.clamp(Math.trunc(jobIndex) || 0, 0, Math.max(experiences.length - 1, 0))]?.stack ?? []
  const found = stack.map((name) => skills.findIndex((skill) => skill.name === name)).filter((index) => index >= 0)
  return [...new Set(found)].slice(0, JOB_PANELS_MAX)
}

/** Arka di sebelah riwayat kerja, dengan stack pekerjaan yang dibaca dalam satu kolom di sisi luarnya. */
export function besideJobs(frame: Frame, showcase: readonly number[], pixel: number): Layout {
  const room = Math.min((frame.right - frame.left) * PANEL_SHARE.experience, PANEL_MAX, (frame.top - frame.bottom) / (JOB_PANELS_MAX * 0.6))
  const free = frame.right - frame.left - panelGap(frame, pixel) - room
  const span = figureSpan('experience', (frame.left + frame.right) / 2)
  const scale = Math.min((frame.top - frame.bottom) / (FIGURE_HEIGHT + 0.1), free / span)
  // Ruang yang berlebih dibagi ke kedua sisi Arka.
  const gap = panelGap(frame, pixel) + (free - span * scale) * 0.5
  const figure = { x: frame.left, y: (frame.top + frame.bottom) / 2, z: 0, scale }
  const homes = parkAll(figure)
  const step = (panel: number) => panel * 0.6
  // Kolomnya setinggi dada; kolom yang panjang turun supaya tidak melewati kepala Arka.
  const half = ((showcase.length - 1) / 2) * step(room)
  const y = Math.min(figure.y + 0.42 * scale + half, figure.y + 1.42 * scale) - half
  const panels = fitColumn(homes, [...showcase], { outer: frame.right, room, y, step, side: 1, bow: 0, turn: 0.24 })
  slideFigure('experience', figure, ({ right }) => (showcase.length > 0 ? panels.left : frame.right - room) - gap - right)
  return { homes, figure, ground: { ...floorAt(figure), width: 1.2 * scale } }
}
