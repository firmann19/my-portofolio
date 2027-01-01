import { pageMargin } from '@/config/page-frame'
import { skills } from '@/data/portfolio'
import { createStackLayout, type StackShape } from '../skill-stack/layout'
import { FIGURE_HEIGHT, floorAt, HEADER_PIXELS, type Frame } from './arrange'
import type { ScreenSize } from './composition'

/** Teks keahlian memakai 34% kolom halaman; stack mulai sesudahnya. */
export const STACK_SHARE = 0.38
/** Di HP judul memakai bagian atas layar dan penjelasan bagian bawahnya; di layar lebar teksnya di kiri. Dalam piksel. */
export const STACK_TOP = { mobile: 152, desktop: HEADER_PIXELS + 22 }
export const STACK_BOTTOM = { mobile: 194, desktop: 26 }
/** Tepi kiri dan kanan stack di HP, dalam pecahan lebar layar. */
export const STACK_EDGE = 0.035
/** Dua kolom ubin untuk ruang yang tinggi. Tiga kolom untuk ruang yang pendek, supaya barisnya lebih sedikit dan ubinnya tetap besar. */
const STACK_SHAPES: Record<'mobile' | 'desktop', { tall: StackShape; short: StackShape; tallFrom: number }> = {
  mobile: { tall: { columns: 2, rowGap: 0.1 }, short: { columns: 3, rowGap: 0.1 }, tallFrom: 1.34 },
  desktop: { tall: { columns: 2, rowGap: 0.08 }, short: { columns: 3, rowGap: 0.08 }, tallFrom: 0.7 },
}

/** Bentuk stack untuk ukuran layar ini. Objeknya selalu sama, jadi aman sebagai dependency. */
export function stackShapeFor(size: ScreenSize, mobile: boolean) {
  const screen = mobile ? 'mobile' : 'desktop'
  const width = mobile ? size.width * (1 - 2 * STACK_EDGE) : (size.width - 2 * pageMargin(size.width)) * (1 - STACK_SHARE)
  const height = size.height - STACK_TOP[screen] - STACK_BOTTOM[screen]
  const { tall, short, tallFrom } = STACK_SHAPES[screen]
  return height / width >= tallFrom ? tall : short
}

/** Stack aplikasi sebagai benda utama, dan Arka yang lebih kecil di kanan bawahnya. */
export function presentStack(area: Frame, mobile: boolean, shape: StackShape) {
  const width = area.right - area.left
  // Di tablet tegak Arka berdiri di bawah stack; di HP ia hanya mengisi sudut kosong di kanan bawah.
  const below = !mobile && area.top - area.bottom > width * 1.35
  const height = below ? Math.min(area.top - area.bottom, width * 2.2) : area.top - area.bottom
  const middle = (area.top + area.bottom) / 2
  const frame = { ...area, top: middle + height / 2, bottom: middle - height / 2 }
  const figureHeight = mobile ? height * 0.2 : below ? Math.min(height * 0.3, width * 0.62) : Math.min(height * 0.46, width * 0.46)
  const figureScale = figureHeight / FIGURE_HEIGHT
  const figure = {
    x: frame.right - 0.62 * figureScale,
    y: frame.bottom + 0.04 + figureHeight / 2,
    z: 0.3,
    scale: figureScale,
  }
  const stackFrame = {
    ...frame,
    right: mobile || below ? frame.right : frame.right - 1.05 * figureScale,
    bottom: below ? frame.bottom + figureHeight * 0.92 : frame.bottom,
  }
  const stack = createStackLayout(stackFrame, {
    shape,
    // Di kolom sempit stack-nya lebih menghadap depan, supaya ubinnya tetap besar.
    ...(mobile || below ? { tilt: 0.72, yaw: 0.2 } : { tilt: 0.87, yaw: 0.34 }),
    z: 0,
  })
  const { x, y, unit } = stack.poses.closed
  const homes = skills.map(() => ({ x, y, z: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scale: unit, parked: false }))
  return {
    homes,
    figure,
    ground: floorAt(figure),
    // Di sini Arka berdiri di bawah stack; kalau ia diam, stack-nya akan melintas di belakangnya.
    figureScroll: mobile || below ? ('skills' as const) : null,
    stack,
    stackGround: { x, y: stackFrame.bottom + 0.02, width: unit * stack.plan.width * 1.12 },
  }
}
