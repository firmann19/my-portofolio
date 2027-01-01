import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { CanvasTexture, MathUtils, type Group, type MeshBasicMaterial } from 'three'
import { STUDIO_LIGHTS } from '@/config/studio'
import type { Theme } from '@/config/theme'
import type { VanishState } from '../figure/types'
import type { Composition, ScrollKey } from '../layout/composition'
import { shiftOf } from './scroll-shift'

function createSoftDisc() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.45, '#777')
    gradient.addColorStop(1, '#000')
    context.fillStyle = gradient
    context.fillRect(0, 0, 128, 128)
  }
  return new CanvasTexture(canvas)
}

const FLOOR_DEPTH = -0.7

interface GroundShadowProps {
  theme: Theme
  ground: Composition['ground']
  scroll: ScrollKey | null
  pixel: number
  vanish: RefObject<VanishState>
  reducedMotion: boolean
}

/** Bayangan lembut di lantai, supaya Arka tidak tampak menggantung. */
export function GroundShadow({ theme, ground, scroll, pixel, vanish, reducedMotion }: GroundShadowProps) {
  const group = useRef<Group>(null)
  const surface = useRef<MeshBasicMaterial>(null)
  const texture = useMemo(() => createSoftDisc(), [])
  const shifted = useRef({ scroll, by: 0 })
  useEffect(() => () => texture.dispose(), [texture])
  const { floor, floorOpacity } = STUDIO_LIGHTS[theme]

  useFrame((_, delta) => {
    const disc = group.current
    if (!disc || !surface.current) return
    const { phase, amount } = vanish.current
    surface.current.opacity = floorOpacity * (1 - amount * 0.85)
    // Memudar di tempat lama bersama Arka, lalu muncul lagi di tempat baru.
    if (phase === 'leaving' && !reducedMotion) return
    const by = shiftOf(scroll, pixel, FLOOR_DEPTH)
    if (shifted.current.scroll === scroll) disc.position.y += by - shifted.current.by
    shifted.current = { scroll, by }
    const time = Math.min(delta, 0.1)
    const goal = ground ? ground.width : 0.001
    const width = reducedMotion || amount === 1 ? goal : MathUtils.damp(disc.scale.x, goal, ground ? 4 : 10, time)
    disc.scale.set(width, width * 0.13, 1)
    disc.visible = width > 0.02
    if (!ground) return
    // Saat baru muncul lagi, bayangan langsung ada di tempatnya; selebihnya bergeser bersama Arka.
    const follow = reducedMotion || amount === 1 || width < 0.2 ? 1 : 1 - Math.exp(-6 * time)
    disc.position.x += (ground.x - disc.position.x) * follow
    disc.position.y += (ground.y + by - disc.position.y) * follow
  })

  return (
    <group ref={group} scale={0.001} position-z={FLOOR_DEPTH}>
      <mesh renderOrder={-1}>
        <planeGeometry args={[1.5, 1.5]} />
        <meshBasicMaterial ref={surface} color={floor} alphaMap={texture} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
