import { pageMargin } from '@/config/page-frame'
import type { SectionId } from '@/data/portfolio'
import type { ProjectWindow } from '@/stores/scene-scroll'
import { WORLD_HEIGHT } from '../shared/camera'
import { FIGURE_HEIGHT, HEADER_PIXELS, PANEL, PANEL_SHARE, parkAll, slideFigure, type Frame } from './arrange'
import type { Composition, ScreenSize } from './composition'
import { belowCraft, CONTACT_SHARE } from './contact'
import { besideJobs, EXPERIENCE_GAP, EXPERIENCE_SHARE, jobSkills } from './experience'
import { flank, shorten } from './hero'
import { floatBeside, overWindow, projectSkills, projectWindowShare } from './projects'
import { presentStack, STACK_BOTTOM, STACK_EDGE, STACK_SHARE, STACK_TOP, stackShapeFor } from './skills'

export function createComposition(
  section: SectionId,
  size: ScreenSize,
  mobile: boolean,
  /** Pekerjaan atau proyek yang sedang dibaca. */
  index: number,
  projectWindow: ProjectWindow | null,
): Composition {
  const view = { width: (WORLD_HEIGHT * size.width) / size.height, height: WORLD_HEIGHT }
  const base = {
    view,
    pixel: view.height / size.height,
    panelScroll: null,
    figureScroll: null,
    ceiling: view.height * (0.5 - HEADER_PIXELS / size.height),
    panel: PANEL,
    stack: null,
    stackGround: null,
    craft: null,
    lift: null,
    ground: null,
    grip: null,
    reading: null,
    showcase: [],
    restLight: 0,
  }

  /** Dari pecahan layar (0 sampai 1 dari kiri atas) ke satuan dunia. */
  const frameOf = (left: number, right: number, top: number, bottom: number): Frame => ({
    left: (left - 0.5) * view.width,
    right: (right - 0.5) * view.width,
    top: (0.5 - top) * view.height,
    bottom: (0.5 - bottom) * view.height,
  })

  const margin = pageMargin(size.width) / size.width
  /** Dari pecahan lebar kolom halaman ke pecahan layar, supaya objek sejajar dengan teks. */
  const column = (share: number) => margin + share * (1 - 2 * margin)

  /**
   * Di HP kartu memenuhi layar, jadi Arka berdiri kecil di kanan judul dan semua panel disimpan.
   * Kakinya tertutup teks atau kartu di bawah judul. Ukurannya dalam piksel karena judulnya juga.
   */
  const beside = (topPixels: number, heightPixels: number): Composition => {
    const scale = ((heightPixels / size.height) * view.height) / FIGURE_HEIGHT
    const top = topPixels / size.height
    const figure = {
      x: (0.5 - margin) * view.width,
      y: (0.5 - top) * view.height - (FIGURE_HEIGHT / 2) * scale,
      z: -0.4,
      scale,
    }
    slideFigure(section, figure, ({ right }) => (0.5 - margin) * view.width - right)
    return { ...base, figure, homes: parkAll(figure) }
  }

  switch (section) {
    case 'hero': {
      const target = mobile ? frameOf(0.05, 0.95, 0.56, 0.975) : shorten(frameOf(column(0.52), column(1), 0.11, 0.93))
      const layout = flank(target, mobile ? PANEL_SHARE.heroMobile : PANEL_SHARE.hero, base.pixel)
      // Di HP Arka berdiri di antara teks dan bagian berikutnya, jadi ia ikut tergulir juga.
      return { ...base, ...layout, panelScroll: 'hero', figureScroll: mobile ? 'hero' : null }
    }

    case 'skills': {
      const screen = mobile ? 'mobile' : 'desktop'
      const [left, right] = mobile ? [STACK_EDGE, 1 - STACK_EDGE] : [column(STACK_SHARE), column(1)]
      const target = frameOf(left, right, STACK_TOP[screen] / size.height, 1 - STACK_BOTTOM[screen] / size.height)
      return { ...base, ...presentStack(target, mobile, stackShapeFor(size, mobile)), panelScroll: 'skills' }
    }

    case 'projects': {
      const x = (px: number) => (px / size.width - 0.5) * view.width
      const y = (px: number) => (0.5 - px / size.height) * view.height
      if (mobile) {
        const right = (0.5 - margin) * view.width
        const { figure, grip } = overWindow(y(projectWindow?.top ?? 0.2 * size.height), y(HEADER_PIXELS + 14), right)
        return { ...base, figure, grip, homes: parkAll(figure), figureScroll: 'projects', reading: { x: 0, y: grip.y - 1.2 * figure.scale } }
      }
      const showcase = projectSkills(index)
      // Sebelum halaman sempat mengukurnya, jendelanya dikira-kira dari lebar kolomnya.
      const { right, top, bottom, busy } = projectWindow ?? {
        right: column(projectWindowShare(size.width)) * size.width,
        top: 0.16 * size.height,
        bottom: 0.94 * size.height,
        busy: [],
      }
      const edge = { x: x(right), top: y(top), bottom: y(bottom), busy: busy.map(([from, to]) => [y(to), y(from)] as const) }
      // Di kolom yang sempit Arka boleh melayang sampai ke pinggir halaman; panelnya tidak.
      const limit = { right: (column(1) - 0.5) * view.width, figure: x(size.width - 10), top: y(HEADER_PIXELS + 12), bottom: y(size.height - 14) }
      return {
        ...base,
        ...floatBeside(edge, limit, showcase, base.pixel),
        panelScroll: 'projects',
        figureScroll: 'projects',
        reading: { x: edge.x - 0.12 * view.width, y: 0.02 * view.height },
        showcase,
      }
    }

    case 'experience': {
      if (mobile) {
        const composition = beside(82, 260)
        return { ...composition, reading: { x: 0, y: composition.figure.y - 0.9 * composition.figure.scale } }
      }
      const target = frameOf(column(EXPERIENCE_SHARE) + EXPERIENCE_GAP / size.width, column(1), 0.13, 0.94)
      const showcase = jobSkills(index)
      return {
        ...base,
        ...besideJobs(target, showcase, base.pixel),
        reading: { x: (column(0.3) - 0.5) * view.width, y: 0.04 * view.height },
        showcase,
        restLight: 0.25,
      }
    }

    case 'contact': {
      if (mobile) {
        // Judulnya memakai 62% kolom. Kartu formulir menutupi Arka dari lutut ke bawah.
        const target = frameOf(column(0.62) + 12 / size.width, column(1), 80 / size.height, 352 / size.height)
        const composition = belowCraft(target, 0.26)
        return { ...base, ...composition, lift: { ...composition.lift, lowers: false }, ground: null, reading: { x: 0, y: composition.figure.y - 0.9 * composition.figure.scale } }
      }
      const target = frameOf(column(CONTACT_SHARE), column(1), (HEADER_PIXELS + 22) / size.height, 1 - 26 / size.height)
      return { ...base, ...belowCraft(target, 0.42), reading: { x: (column(0.28) - 0.5) * view.width, y: 0 } }
    }
  }
}
