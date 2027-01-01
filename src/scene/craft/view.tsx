import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
} from 'three'
import { SKILL_TONES, STUDIO_PALETTES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { toTileColor } from '../shared/colors'
import { createSlab } from '../shared/slab'
import { usePrepared } from '../shared/use-prepared'
import type { Craft, CraftPalette } from './craft'
import { createInkMaterial, createSlabMaterials, KIND } from './ink'
import { MARK_COUNTS } from './shapes'

const BASE = 0.4
const DEPTH = 0.045
const CORNER = 0.055
/** Lebar tepi logam di sekeliling kaca. */
const FRAME = 0.012
/** Tiap lempeng: kaca, garis tepi, lalu tanda-tandanya. */
const LAYERS = 2
const INKS = MARK_COUNTS.reduce((sum, count) => sum + count + LAYERS, 0)
const PLATES = MARK_COUNTS.length
const RODS = 4 * (PLATES - 1)
/** Geseran pointer lebih dari ini berarti memutar karya, bukan mengetuknya. */
const DRAG_SLOP = 8

const matrix = new Matrix4()
const position = new Vector3()
const size = new Vector3()
const point = new Vector3()
const quaternion = new Quaternion()
const FORWARD = new Vector3(0, 0, 1)
const UPRIGHT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)
const color = new Color()
const HIDDEN = new Matrix4().makeScale(0, 0, 0)

function createParts() {
  const slab = createSlab({ width: BASE, height: BASE, depth: DEPTH, corner: CORNER, bevel: 0.011 })
  const plane = new PlaneGeometry(1, 1)
  const add = (geometry: typeof slab | typeof plane, name: string, count: number, width: number) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(count * width), width)
    attribute.setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  }
  return {
    slab,
    plane,
    rod: new CylinderGeometry(0.011, 0.011, 1, 8),
    grow: add(slab, 'grow', PLATES, 2),
    box: add(plane, 'box', INKS, 4),
    tint: add(plane, 'tint', INKS, 4),
    trait: add(plane, 'trait', INKS, 3),
    seat: add(plane, 'seat', INKS, 3),
    ink: createInkMaterial(),
    steel: createSlabMaterials(),
    glow: createGlow(),
  }
}

function createColors(theme: Theme) {
  const palette = STUDIO_PALETTES[theme]
  const tones = SKILL_TONES[theme]
  const graphite = new Color(palette.graphite)
  const marks: CraftPalette = {
    ink: new Color('#e9edf4'),
    muted: new Color(palette.rim).lerp(new Color('#ffffff'), theme === 'light' ? 0.25 : 0.1),
    accent: new Color(tones.frontend.rest),
    blue: new Color(tones.backend.rest),
    green: new Color(tones.database.rest),
    panel: graphite.clone().lerp(new Color(palette.metal), 0.42),
    deep: new Color(palette.shade),
  }
  return {
    marks,
    lit: new Color(tones.frontend.lit),
    glass: graphite.clone().lerp(new Color(palette.rim), 0.2),
    shade: new Color(palette.shade),
    metal: new Color(palette.metal),
    accent: new Color(palette.accent),
    // Dari lempeng belakang ke depan, sama dengan urutan lapisan di Skills.
    layers: [tones.database, tones.backend, tones.frontend].map(({ rest, lit }) => ({
      rest: new Color(rest),
      lit: new Color(lit),
      glass: graphite.clone().lerp(toTileColor(rest), 0.55),
    })),
  }
}

/** Tulis letak, ukuran, dan warna semua bagian karya pada frame ini. */
function draw(
  craft: Craft,
  parts: ReturnType<typeof createParts>,
  colors: ReturnType<typeof createColors>,
  slabs: InstancedMesh,
  inks: InstancedMesh,
  rods: InstancedMesh,
) {
  const width = craft.width.value
  const height = craft.height.value
  const gap = craft.gap.value
  const tint = craft.tint.value

  let ink = 0
  /** Tulis satu tanda ke atribut instance. */
  const write = (
    x: number, y: number, z: number, turn: number,
    w: number, h: number, r: number, line: number,
    shade: Color, alpha: number, fill: number, glow: number, kind: number,
  ) => {
    quaternion.setFromAxisAngle(FORWARD, turn)
    inks.setMatrixAt(ink, alpha > 0.004 ? matrix.compose(position.set(x, y, z), quaternion, size.setScalar(1)) : HIDDEN)
    parts.box.setXYZW(ink, w, h, r, line)
    parts.tint.setXYZW(ink, shade.r, shade.g, shade.b, alpha)
    parts.trait.setXYZ(ink, fill, glow, kind)
    parts.seat.setXYZ(ink, x, y, turn)
    ink++
  }

  for (let plate = 0; plate < PLATES; plate++) {
    const layer = colors.layers[plate]
    const fromFront = PLATES - 1 - plate
    // Saat menyatu, dua lempeng belakang bersembunyi tepat di dalam yang depan.
    const front = fromFront === 0
    const apart = Math.min(gap / 0.06, 1)
    const z = (front ? gap : gap - fromFront * gap) - (front ? 0 : (1 - apart) * 0.004)
    const shown = front || gap > 0.015
    const shrink = front ? 0 : (1 - apart) * 0.03
    const w = width - shrink
    const h = height - shrink
    slabs.setMatrixAt(plate, shown ? matrix.makeTranslation(0, 0, z) : HIDDEN)
    slabs.setColorAt(plate, color.copy(colors.metal).lerp(layer.rest, tint * 0.45))
    parts.grow.setXY(plate, (w - BASE) / 2, (h - BASE) / 2)

    const face = z + DEPTH / 2 + 0.0015
    const visible = shown ? 1 : 0
    color.copy(colors.glass).lerp(layer.glass, front ? tint * 0.8 : 1)
    write(0, 0, face, 0, w - FRAME * 2, h - FRAME * 2, CORNER - FRAME, 0, color, visible, 0, 0, KIND.glass)
    color.copy(colors.metal).lerp(layer.lit, front ? Math.max(tint, craft.halo.value * 0.75, craft.pulse) : 1)
    write(0, 0, face + 0.001, 0, w - 0.004, h - 0.004, CORNER - 0.002, FRAME, color, visible * 0.95, 0, craft.pulse, KIND.rim)
    craft.tracks[plate].forEach((track, index) => {
      const lift = craft.readLift(track.x.value, track.y.value)
      write(
        track.x.value, track.y.value, face + 0.002 + index * 0.0006 + lift, track.turn.value,
        Math.max(track.w.value, 0.001), Math.max(track.h.value, 0.001), Math.max(track.r.value, 0), track.line.value,
        track.color, track.alpha.value * visible, track.fill.value, track.glow.value + lift * 5 + craft.pulse, KIND.plain,
      )
    })
  }

  // Empat batang tembaga menahan lapisan yang direnggangkan.
  for (let i = 0; i < RODS; i++) {
    const lower = Math.floor(i / 4)
    if (gap < 0.02) {
      rods.setMatrixAt(i, HIDDEN)
      continue
    }
    const x = (i & 1 ? 1 : -1) * (width / 2 - 0.05)
    const y = (i & 2 ? 1 : -1) * (height / 2 - 0.05)
    const from = gap - (PLATES - 1 - lower) * gap
    rods.setMatrixAt(i, matrix.compose(position.set(x, y, from + gap / 2), UPRIGHT, size.set(1, gap - DEPTH, 1)))
  }

  const { uniforms } = parts.ink
  uniforms.uSweep.value = craft.readSweep()
  uniforms.uSheen.value = craft.rotation.y * 0.6 + craft.rotation.x * 0.25
  uniforms.uRun.value = craft.run.value
  uniforms.uRunAt.value = craft.runAt
  uniforms.uDim.value = craft.dim
  uniforms.uSpot.value.copy(craft.spot)
  uniforms.uPlate.value.set(width / 2, height / 2)
  for (const mesh of [slabs, inks, rods]) mesh.instanceMatrix.needsUpdate = true
  if (slabs.instanceColor) slabs.instanceColor.needsUpdate = true
  for (const attribute of [parts.grow, parts.box, parts.tint, parts.trait, parts.seat]) attribute.needsUpdate = true
}

interface CraftViewProps {
  craft: Craft
  /** Letak telapak Arka, ditulis Arka lebih dulu di frame yang sama. */
  palm: RefObject<Vector3>
  theme: Theme
  /** Section kontak sedang terbuka. */
  open: boolean
  reducedMotion: boolean
  onHover: (hovering: boolean) => void
  onHold: (holding: boolean) => void
  onTap: () => void
}

/** Satu karya di samping Arka: pesan, rancangan, lapisan aplikasi, lalu halaman jadi. */
export function CraftView({ craft, palm, theme, open, reducedMotion, onHover, onHold, onTap }: CraftViewProps) {
  const root = useRef<Group>(null)
  const slabs = useRef<InstancedMesh>(null)
  const inks = useRef<InstancedMesh>(null)
  const rods = useRef<InstancedMesh>(null)
  const halo = useRef<Mesh>(null)
  const haloLight = useRef<MeshBasicMaterial>(null)
  const hitArea = useRef<Mesh>(null)

  const parts = useMemo(() => createParts(), [])
  useEffect(
    () => () => {
      for (const part of [parts.slab, parts.plane, parts.rod, parts.ink, parts.steel.surface, parts.steel.depth, parts.glow]) part.dispose()
    },
    [parts],
  )
  useLayoutEffect(() => {
    if (!slabs.current) return
    slabs.current.customDepthMaterial = parts.steel.depth
    // Warna per lempeng mengubah shadernya, jadi harus ada sebelum disiapkan.
    slabs.current.setColorAt(0, color)
  }, [parts])

  usePrepared(root, open, craft.markPrepared)

  const colors = useMemo(() => createColors(theme), [theme])

  useLayoutEffect(() => {
    craft.setPalette(colors.marks)
    parts.ink.uniforms.uLit.value.copy(colors.lit)
    parts.ink.uniforms.uDeep.value.copy(colors.shade)
  }, [craft, colors, parts])

  useFrame((_, delta) => {
    const group = root.current
    if (!group?.parent) return
    // Karya dihitung di ruang induknya, yang ikut terangkat saat Arka berdiri di atas footer.
    const hand = group.parent.worldToLocal(point.copy(palm.current))
    if (reducedMotion) craft.settle(hand)
    else craft.advance(delta, hand)
    if ( !slabs.current || !inks.current || !rods.current || !hitArea.current || !halo.current || !haloLight.current) return
    group.visible = halo.current.visible = craft.visible
    if (!craft.visible) {
      hitArea.current.position.set(0, 1000, 0)
      return
    }

    const { width, height, gap } = craft
    const scale = craft.readScale()
    group.position.copy(craft.position)
    group.rotation.copy(craft.rotation)
    group.scale.setScalar(Math.max(scale, 0.0001))
    draw(craft, parts, colors, slabs.current, inks.current, rods.current)

    halo.current.position.copy(craft.position).setZ(craft.position.z - 0.45)
    // Cahayanya selalu menghadap kamera, jadi ikut menyempit saat karyanya menoleh atau rebah.
    const { x: tilt, y: yaw } = craft.rotation
    halo.current.scale.set((width.value * Math.cos(yaw) + 0.75) * scale, (height.value * Math.cos(tilt) + 0.75) * scale, 1)
    haloLight.current.opacity = Math.min((craft.halo.value + craft.pulse * 0.6) * (1 - craft.dim * 0.7) * 0.5, 0.85)

    hitArea.current.position.copy(craft.position)
    hitArea.current.rotation.copy(craft.rotation)
    hitArea.current.scale.set(width.value * scale, height.value * scale, (DEPTH * 2 + gap.value * 2) * scale)
  })

  const drag = useRef<{ id: number; x: number; y: number; turning: boolean } | null>(null)
  const hoverAt = (event: ThreeEvent<PointerEvent>) => {
    if (!root.current) return
    root.current.worldToLocal(point.copy(event.point))
    craft.hoverAt(point.x, point.y)
  }

  // Selama ditekan, pointer boleh keluar dari karyanya, jadi geraknya diikuti dari jendela.
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') craft.pointTo((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2)
      const held = drag.current
      if (!held || held.id !== event.pointerId) return
      const dx = event.clientX - held.x
      const dy = event.clientY - held.y
      if (!held.turning && Math.hypot(dx, dy) < DRAG_SLOP) return
      held.turning = true
      craft.turnBy(dx * 0.007, dy * 0.005)
    }
    const end = (event: PointerEvent) => {
      if (drag.current?.id !== event.pointerId) return
      drag.current = null
      craft.release()
      if (event.pointerType === 'touch') craft.leave()
      onHold(false)
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [craft, onHold])

  return (
    <>
      <group ref={root} visible={false}>
        <instancedMesh ref={slabs} args={[parts.slab, parts.steel.surface, PLATES]} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
        <instancedMesh ref={rods} args={[parts.rod, undefined, RODS]} frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={colors.accent} roughness={0.35} metalness={0.4} />
        </instancedMesh>
        <instancedMesh ref={inks} args={[parts.plane, parts.ink, INKS]} frustumCulled={false} renderOrder={1} raycast={() => null} />
      </group>
      <mesh ref={halo} raycast={() => null}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial ref={haloLight} color={colors.accent} alphaMap={parts.glow} transparent depthWrite={false} opacity={0} />
      </mesh>
      <mesh
        ref={hitArea}
        visible={false}
        position-y={1000}
        onPointerMove={(event) => {
          event.stopPropagation()
          if (reducedMotion || event.pointerType === 'touch') return
          hoverAt(event)
          onHover(true)
        }}
        onPointerOut={() => {
          craft.leave()
          onHover(false)
        }}
        onPointerDown={(event) => {
          event.stopPropagation()
          if (reducedMotion || event.button !== 0 || !event.isPrimary) return
          hoverAt(event)
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, turning: false }
          craft.press()
          onHold(true)
        }}
        onClick={(event) => {
          event.stopPropagation()
          if (reducedMotion || event.delta > DRAG_SLOP || !root.current) return
          root.current.worldToLocal(point.copy(event.point))
          craft.tap(point.x, point.y)
          onTap()
        }}
      >
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
    </>
  )
}

/** Cahaya lembut berbentuk kotak membulat, supaya mengikuti bentuk karyanya. */
function createGlow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    const image = context.createImageData(128, 128)
    for (let i = 0; i < 128 * 128; i++) {
      const x = Math.max(Math.abs((i % 128) / 63.5 - 1) - 0.42, 0) / 0.58
      const y = Math.max(Math.abs(Math.floor(i / 128) / 63.5 - 1) - 0.42, 0) / 0.58
      const far = Math.min(Math.hypot(x, y), 1)
      const light = Math.round(255 * (1 - far) ** 2.2)
      image.data.set([light, light, light, 255], i * 4)
    }
    context.putImageData(image, 0, 0)
  }
  return new CanvasTexture(canvas)
}
