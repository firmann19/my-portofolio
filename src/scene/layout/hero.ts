import { FIGURE_HEIGHT, figureSpan, fitColumn, floorAt, indexesOf, panelGap, parkAll, slideFigure, type Frame, type Layout } from './arrange'

/** Panel di tiap sisi Arka pada pembuka halaman. */
const FLANK_ROWS = 3

/** Di tablet tegak kolomnya tinggi dan sempit; batasi supaya panel tidak menjauh dari Arka. */
export function shorten(frame: Frame): Frame {
  const middle = (frame.top + frame.bottom) / 2
  const half = Math.min(frame.top - frame.bottom, (frame.right - frame.left) * 1.5) / 2
  return { ...frame, top: middle + half, bottom: middle - half }
}

/** Arka di tengah, tiga panel frontend di kirinya, lalu backend dan database di kanannya. */
export function flank(frame: Frame, panelShare: number, pixel: number): Layout {
  const width = frame.right - frame.left
  const gap = panelGap(frame, pixel)
  const height = frame.top - frame.bottom
  const centerX = (frame.left + frame.right) / 2
  const span = figureSpan('hero', centerX)
  const bow = 0.02 * width
  const room = width * panelShare
  const figureScale = Math.min(height / (FIGURE_HEIGHT + 0.1), (width - 2 * (room + bow + gap)) / span)
  const figure = { x: centerX, y: frame.bottom + 0.04 + (FIGURE_HEIGHT / 2) * figureScale, z: 0, scale: figureScale }

  const homes = parkAll(figure)
  const column = {
    // Yang diukur seluruh kolomnya, termasuk lengkungnya.
    room: room + bow,
    y: figure.y + 0.12 * figureScale,
    step: (scale: number) => Math.min((FIGURE_HEIGHT * 0.74 * figureScale) / FLANK_ROWS, scale * 0.85),
    bow,
    turn: 0.3,
  }
  const others = [...indexesOf('backend').slice(0, FLANK_ROWS - 1), ...indexesOf('database')].slice(0, FLANK_ROWS)
  const before = fitColumn(homes, indexesOf('frontend').slice(0, FLANK_ROWS), { ...column, outer: frame.left, side: -1 })
  const after = fitColumn(homes, others, { ...column, outer: frame.right, side: 1 })
  slideFigure('hero', figure, ({ left, right }) => (before.right + after.left - left - right) / 2)
  return { homes, figure, ground: floorAt(figure) }
}
