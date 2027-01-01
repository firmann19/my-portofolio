import { FIGURE_HEIGHT, floorAt, parkAll, type Frame } from './arrange'

/** Formulir dan tahap kerja memakai 56% kolom halaman; adegan mulai sesudahnya. */
export const CONTACT_SHARE = 0.6
/** Ruang untuk bentuk karya yang paling lebar dan paling tinggi, dalam satuannya, termasuk saat menoleh. */
const CRAFT_WIDTH = 1.42
const CRAFT_HEIGHT = 1.12
const SHOE_REACH = 0.37

/** Kontak: karya di atas setinggi `share` bingkainya, dan Arka di bawahnya dengan satu tangan terbuka ke karya itu. */
export function belowCraft(frame: Frame, share: number) {
  const width = frame.right - frame.left
  const height = frame.top - frame.bottom
  const centerX = (frame.left + frame.right) / 2
  const unit = Math.min(width / CRAFT_WIDTH, (height * share) / CRAFT_HEIGHT)
  const craftHeight = unit * CRAFT_HEIGHT
  const gap = 0.12 * unit
  // Di kolom yang tinggi dan sempit Arka tidak dibesarkan terus, supaya tetap sepadan dengan karyanya.
  const scale = Math.min((height - craftHeight - gap) / (FIGURE_HEIGHT + 0.05), (width * 1.6) / FIGURE_HEIGHT)
  const total = craftHeight + gap + FIGURE_HEIGHT * scale
  const top = (frame.top + frame.bottom + total) / 2
  const x = Math.min(centerX + 0.06 * width + 0.4 * scale, frame.right - 0.54 * scale)
  const figure = { x, y: top - total + (FIGURE_HEIGHT / 2) * scale, z: 0, scale }
  return {
    figure,
    homes: parkAll(figure),
    ground: floorAt(figure),
    craft: { x: centerX, y: top - craftHeight / 2, z: 0, unit, handUnit: 0.9 * scale },
    lift: { x: centerX, top, floor: top - total, toe: SHOE_REACH * scale, limit: frame.top, lowers: true },
  }
}
