import { CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import type { StudioPalette } from '@/config/studio'
import type { SkillLayer } from '@/data/portfolio'
import type { PanelSize } from '../shared/slab'

const PIXELS_PER_UNIT = 480
const NAME_FONT = "'Space Grotesk Variable', system-ui, sans-serif"
const CODE_FONT = "'JetBrains Mono Variable', ui-monospace, monospace"
const FONT_TIMEOUT_MS = 2000

const NAME_WEIGHT = 700
/** Jarak isi panel dari tepi kiri dan kanan. */
const INSET_LEFT = 0.11
const INSET_RIGHT = 0.055
const NAME_SIZE_MAX = 0.17
const MARK_SIZE = 0.105

const nameFont = (size: number) => `${NAME_WEIGHT} ${size}px ${NAME_FONT}`
const codeFont = (size: number) => `700 ${size}px ${CODE_FONT}`

/** Selesai saat font siap, atau setelah batas waktu supaya panel tetap muncul dengan font sistem. */
export const panelFontsReady: Promise<unknown> = Promise.race([
  Promise.all([document.fonts.load(nameFont(32)), document.fonts.load(codeFont(32))]).catch(() => null),
  new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS)),
])

/** Satu ukuran huruf untuk semua panel: yang terbesar yang masih memuat nama terpanjang. */
export function fitNameSize(names: string[], { width }: PanelSize) {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return NAME_SIZE_MAX
  context.font = nameFont(100)
  const room = width - INSET_LEFT - INSET_RIGHT
  return names.reduce((size, name) => Math.min(size, (room / context.measureText(name).width) * 100), NAME_SIZE_MAX)
}

function createCanvas({ width, height }: PanelSize) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * PIXELS_PER_UNIT)
  canvas.height = Math.ceil(height * PIXELS_PER_UNIT)
  return canvas
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 8
  return texture
}

/** Gambar putih di latar hitam, dipakai sebagai alphaMap: warnanya diatur dari material. */
function createMask(size: PanelSize, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = createCanvas(size)
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#000'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.scale(PIXELS_PER_UNIT, PIXELS_PER_UNIT)
    context.fillStyle = '#fff'
    context.strokeStyle = '#fff'
    draw(context)
  }
  return toTexture(canvas)
}

/** Teks ditulis dalam piksel, bukan satuan panel, karena browser membulatkan ukuran huruf yang sangat kecil. */
function writeText(context: CanvasRenderingContext2D, text: string, x: number, baseline: number) {
  context.save()
  context.scale(1 / PIXELS_PER_UNIT, 1 / PIXELS_PER_UNIT)
  context.fillText(text, x * PIXELS_PER_UNIT, baseline * PIXELS_PER_UNIT)
  context.restore()
}

export function createNameTexture(name: string, size: PanelSize, fontSize: number) {
  return createMask(size, (context) => {
    context.font = nameFont(fontSize * PIXELS_PER_UNIT)
    writeText(context, name, INSET_LEFT, size.height * 0.8)
  })
}

/** Pemanjangan huruf di ubin yang rebah, supaya proporsinya tetap wajar dilihat dari kamera. */
const TILE_STRETCH = 1.36

/** Nama untuk ubin di stack: lebih tinggi, karena ubinnya dilihat miring. */
export function createTileNameTexture(name: string, size: PanelSize, fontSize: number) {
  return createMask(size, (context) => {
    context.font = nameFont(fontSize * PIXELS_PER_UNIT)
    context.save()
    context.scale(1, TILE_STRETCH)
    writeText(context, name, INSET_LEFT, (size.height * 0.84) / TILE_STRETCH)
    context.restore()
  })
}

const MARKS: Record<SkillLayer, string | null> = { frontend: '</>', backend: '{ }', database: null }

/** Tiga lapisan bertumpuk. `x`: titik tengahnya; tingginya dari 0.076 sampai 0.184. */
export function drawLayers(context: CanvasRenderingContext2D, x: number) {
  context.lineWidth = 0.014
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(x, 0.076)
  context.lineTo(x + 0.06, 0.102)
  context.lineTo(x, 0.128)
  context.lineTo(x - 0.06, 0.102)
  context.closePath()
  context.fill()
  context.stroke()
  for (const y of [0.13, 0.158]) {
    context.beginPath()
    context.moveTo(x - 0.06, y)
    context.lineTo(x, y + 0.026)
    context.lineTo(x + 0.06, y)
    context.stroke()
  }
}

/** Tanda kelompok di atas nama, dan garis warna tipis di tepi kiri panel. */
export function createMarkTexture(layer: SkillLayer, size: PanelSize) {
  return createMask(size, (context) => {
    context.beginPath()
    context.roundRect(0.045, 0.075, 0.016, size.height - 0.15, 0.008)
    context.fill()

    const text = MARKS[layer]
    if (text) {
      context.font = codeFont(MARK_SIZE * PIXELS_PER_UNIT)
      writeText(context, text, INSET_LEFT, 0.165)
      return
    }
    drawLayers(context, INSET_LEFT + 0.062)
  })
}

/** Permukaan seperti kaca gelap. Kilapnya dilukis, jadi tidak perlu material transparan yang berat. */
export function createGlassTexture(size: PanelSize, palette: StudioPalette) {
  const canvas = createCanvas(size)
  const context = canvas.getContext('2d')
  const { width, height } = canvas
  if (context) {
    const mix = (from: string, to: string, amount: number) =>
      `#${new Color(from).lerp(new Color(to), amount).getHexString()}`
    const depth = context.createLinearGradient(0, 0, width * 0.25, height)
    depth.addColorStop(0, mix(palette.graphite, palette.rim, 0.16))
    depth.addColorStop(0.45, palette.graphite)
    depth.addColorStop(1, mix(palette.graphite, palette.shade, 0.55))
    context.fillStyle = depth
    context.fillRect(0, 0, width, height)

    // Pantulan miring yang halus.
    const sheen = context.createLinearGradient(width * 0.5, 0, width * 0.95, height)
    sheen.addColorStop(0, 'rgb(255 255 255 / 0)')
    sheen.addColorStop(0.32, 'rgb(255 255 255 / 0.07)')
    sheen.addColorStop(0.33, 'rgb(255 255 255 / 0.025)')
    sheen.addColorStop(0.75, 'rgb(255 255 255 / 0)')
    context.fillStyle = sheen
    context.fillRect(0, 0, width, height)
  }
  const texture = toTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Kilap warna di permukaan panel: terang di kiri atas, dengan satu pantulan miring. */
export function createSheenTexture(size: PanelSize) {
  const canvas = createCanvas(size)
  const context = canvas.getContext('2d')
  const { width, height } = canvas
  if (context) {
    const base = context.createLinearGradient(0, 0, width * 0.45, height)
    base.addColorStop(0, '#f4f4f4')
    base.addColorStop(0.5, '#c4c4c4')
    base.addColorStop(1, '#9c9c9c')
    context.fillStyle = base
    context.fillRect(0, 0, width, height)
    const streak = context.createLinearGradient(width * 0.55, 0, width * 0.86, height * 0.7)
    streak.addColorStop(0, 'rgb(255 255 255 / 0)')
    streak.addColorStop(0.35, 'rgb(255 255 255 / 0.5)')
    streak.addColorStop(0.36, 'rgb(255 255 255 / 0.16)')
    streak.addColorStop(0.8, 'rgb(255 255 255 / 0)')
    context.fillStyle = streak
    context.fillRect(0, 0, width, height)
  }
  const texture = toTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
