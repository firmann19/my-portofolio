import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, DoubleSide, SRGBColorSpace, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { STUDIO_PALETTES, type StudioPalette } from '@/config/studio'
import type { Theme } from '@/config/theme'
import type { PanelState } from './motion/motion'

const PANEL_WIDTH = 0.44
const PANEL_HEIGHT = 0.3

const PIXELS = 1500
const WIDTH = Math.round(PANEL_WIDTH * PIXELS)
const HEIGHT = Math.round(PANEL_HEIGHT * PIXELS)
const INK = '#e6eaf1'

/** Baris kode tanpa kata: [indentasi, potongan-potongan selebar sekian]. Angka negatif berwarna aksen. */
const CODE: [number, number[]][] = [
  [0, [-62, 96, 40]],
  [1, [84, 130]],
  [1, [-54, 70, 112]],
  [2, [148, 58]],
  [2, [96, -44, 72]],
  [1, [66]],
  [0, [40]],
]

function drawPanel({ graphite, shade, metal, accent }: StudioPalette) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (context) {
    const inset = 4
    const glass = context.createLinearGradient(0, 0, WIDTH * 0.4, HEIGHT)
    glass.addColorStop(0, `${graphite}e6`)
    glass.addColorStop(1, `${shade}d2`)
    context.beginPath()
    context.roundRect(inset, inset, WIDTH - inset * 2, HEIGHT - inset * 2, 30)
    context.fillStyle = glass
    context.fill()
    context.strokeStyle = metal
    context.lineWidth = 4
    context.stroke()
    drawCode(context, metal, accent)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function drawCode(context: CanvasRenderingContext2D, metal: string, accent: string) {
  const [left, top, line, bar] = [92, 92, 45, 13]
  CODE.forEach(([indent, parts], row) => {
    const y = top + row * line
    context.fillStyle = `${metal}99`
    context.beginPath()
    context.roundRect(44, y, 18, bar, bar / 2)
    context.fill()
    let x = left + indent * 44
    for (const part of parts) {
      const width = Math.abs(part) * 1.25
      context.fillStyle = part < 0 ? accent : `${INK}cc`
      context.beginPath()
      context.roundRect(x, y, width, bar, bar / 2)
      context.fill()
      x += width + 18
    }
  })
}

/** Panel tipis tembus pandang yang bisa dipanggil Arka di dekat tangannya. */
export function FigurePanel({ panel, theme }: { panel: PanelState; theme: Theme }) {
  const group = useRef<Group>(null)
  const sheet = useRef<Mesh>(null)
  const surface = useRef<MeshBasicMaterial>(null)
  const palette = STUDIO_PALETTES[theme]
  const texture = useMemo(() => drawPanel(palette), [palette])
  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    if (!group.current || !sheet.current || !surface.current) return
    const { open, at, yaw } = panel
    group.current.visible = open > 0.01
    if (!group.current.visible) return
    group.current.position.copy(at)
    group.current.rotation.y = yaw
    // Terbuka dari segaris cahaya: melebar dulu, lalu meninggi.
    const wide = Math.min(open / 0.45, 1)
    const tall = Math.max((open - 0.35) / 0.65, 0.014)
    sheet.current.scale.set(wide, tall, 1)
    surface.current.opacity = Math.min(open * 3, 1)
  })

  return (
    <group ref={group} visible={false}>
      <mesh ref={sheet} renderOrder={2} raycast={() => null}>
        <planeGeometry args={[PANEL_WIDTH, PANEL_HEIGHT]} />
        <meshBasicMaterial ref={surface} map={texture} transparent depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  )
}
