import { CanvasTexture, Color, SRGBColorSpace } from 'three'
import type { StudioPalette } from '@/config/studio'
import { layerLabels, type SkillLayer } from '@/data/portfolio'
import { drawLayers } from '../panels/textures'
import type { StackPlan } from './layout'

const PIXELS = 400
const CODE_FONT = "'JetBrains Mono Variable', ui-monospace, monospace"
const TILE = { width: 1, height: 0.42 }
const SYMBOLS: Record<SkillLayer, string | null> = { frontend: '</>', backend: '{ }', database: null }

const mix = (from: string, to: string, amount: number) => `#${new Color(from).lerp(new Color(to), amount).getHexString()}`

function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * PIXELS)
  canvas.height = Math.round(height * PIXELS)
  const context = canvas.getContext('2d')
  if (context) {
    context.scale(PIXELS, PIXELS)
    draw(context)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Teks ditulis dalam piksel, karena browser membulatkan ukuran huruf yang sangat kecil. */
function write(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, stretch = 1) {
  context.save()
  context.scale(1 / PIXELS, stretch / PIXELS)
  context.font = `600 ${size * PIXELS}px ${CODE_FONT}`
  context.fillText(text, x * PIXELS, (y * PIXELS) / stretch)
  context.restore()
}

/** Kursi ubin satu dek, dari kiri atas permukaan dek. */
const seatsOf = ({ width, height, slots }: StackPlan, deck: number) =>
  slots.filter((slot) => slot.deck === deck).map(({ x, y }) => ({ x: x + width / 2, y: height / 2 - y }))

/** Baris yang dipakai ubin; di belakangnya ada kisi pendingin. */
const usedTop = (seats: { y: number }[]) => Math.min(...seats.map(({ y }) => y)) - TILE.height / 2

/** Permukaan dek: logam gelap dengan dudukan ubin yang sedikit cekung. */
export function createDeckTexture(plan: StackPlan, deck: number, palette: StudioPalette, tone: string) {
  return paint(plan.width, plan.height, (context) => {
    const { width, height } = plan
    const metal = context.createLinearGradient(0, 0, width * 0.6, height)
    metal.addColorStop(0, mix(palette.graphite, tone, 0.3))
    metal.addColorStop(0.5, mix(palette.graphite, tone, 0.14))
    metal.addColorStop(1, mix(palette.shade, tone, 0.16))
    context.fillStyle = metal
    context.fillRect(0, 0, width, height)

    const seats = seatsOf(plan, deck)
    for (const { x, y } of seats) {
      // Bayangan lembut di sekitar dudukan, seolah ubinnya tertanam.
      context.save()
      context.shadowColor = '#000'
      context.shadowBlur = 0.07 * PIXELS
      context.fillStyle = palette.shade
      context.beginPath()
      context.roundRect(x - TILE.width / 2 - 0.012, y - TILE.height / 2 - 0.012, TILE.width + 0.024, TILE.height + 0.024, 0.06)
      context.fill()
      context.restore()
    }
    context.fillStyle = palette.shade
    context.globalAlpha = 0.6
    for (let y = usedTop(seats) - 0.2; y > 0.2; y -= 0.13) {
      context.beginPath()
      context.roundRect(0.22, y - 0.013, width - 0.44, 0.026, 0.013)
      context.fill()
    }
  })
}

/** Bagian dek yang menyala: garis tepi, bingkai dudukan, dan jalur dari ubin ke sudut. */
export function createGlowTexture(plan: StackPlan, deck: number, layer: SkillLayer) {
  return paint(plan.width, plan.height, (context) => {
    const { width, height } = plan
    context.fillStyle = '#000'
    context.fillRect(0, 0, width, height)
    context.strokeStyle = '#fff'
    context.fillStyle = '#fff'
    context.lineWidth = 0.02
    context.beginPath()
    context.roundRect(0.045, 0.045, width - 0.09, height - 0.09, 0.09)
    context.stroke()

    const seats = seatsOf(plan, deck)
    context.lineWidth = 0.012
    context.globalAlpha = 0.6
    for (const { x, y } of seats) {
      context.beginPath()
      context.roundRect(x - TILE.width / 2 - 0.018, y - TILE.height / 2 - 0.018, TILE.width + 0.036, TILE.height + 0.036, 0.07)
      context.stroke()
    }
    const spare = plan.spare[deck]
    if (!spare) return
    // Kursi kosong di baris belakang memuat tanda lapisannya, sedikit ke belakang supaya tidak tertutup ubin.
    const center = spare.x + width / 2
    const middle = height / 2 - spare.y - 0.05
    context.globalAlpha = 0.9
    const symbol = SYMBOLS[layer]
    if (symbol) {
      context.textAlign = 'center'
      write(context, symbol, center, middle + 0.075, 0.2, 1.3)
    } else {
      context.translate(center, middle - 0.34)
      context.scale(2, 2.6)
      drawLayers(context, 0)
    }
  })
}

/** Tulisan di sisi depan dek, yang tetap terlihat saat stack rapat. */
export function createEdgeTexture(width: number, height: number, layer: SkillLayer, count: number) {
  return paint(width, height, (context) => {
    context.fillStyle = '#000'
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#fff'
    const size = height * 0.78
    const baseline = height * 0.72
    write(context, layerLabels[layer], 0.02, baseline, size)
    context.textAlign = 'right'
    write(context, String(count).padStart(2, '0'), width - 0.02, baseline, size)
    context.globalAlpha = 0.8
    context.fillRect(width * 0.42, height * 0.46, width * 0.44, height * 0.09)
  })
}

export function createHaloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    const light = context.createRadialGradient(64, 64, 6, 64, 64, 64)
    light.addColorStop(0, '#fff')
    light.addColorStop(0.4, '#666')
    light.addColorStop(1, '#000')
    context.fillStyle = light
    context.fillRect(0, 0, 128, 128)
  }
  return new CanvasTexture(canvas)
}
