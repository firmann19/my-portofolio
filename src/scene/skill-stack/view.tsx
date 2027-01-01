import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import {
  Color,
  CylinderGeometry,
  Euler,
  MathUtils,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShapeGeometry,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
} from 'three'
import { SKILL_TONES, STUDIO_PALETTES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { skills } from '@/data/portfolio'
import type { PanelSimulation } from '../panels/simulation'
import { toTileColor } from '../shared/colors'
import { createRoundedRect, createSlab } from '../shared/slab'
import { usePrepared } from '../shared/use-prepared'
import { createStackPlan, DECK_THICKNESS, STACK_LAYERS, TILE_BODY, type StackShape } from './layout'
import { createDeckTexture, createEdgeTexture, createGlowTexture, createHaloTexture } from './textures'

const PANEL_DEPTH = 0.05
const EDGE_HEIGHT = DECK_THICKNESS * 0.74
/** Ukuran cahaya di sekitar ubin yang dipilih. */
const HALO = { width: 2.4, height: 1.8 }
const POST_RADIUS = 0.016
/** Penghubung antar dek. Sudut kiri depan kosong, karena di sana ia akan melintas di depan nama ubin. */
const CORNERS = [
  [1, -1],
  [1, 1],
  [-1, 1],
] as const
const POSTS = CORNERS.length * (STACK_LAYERS.length - 1)
/** Lama cahaya berlari dari dek teratas ke terbawah setelah ubin dipilih. */
const PULSE_TIME = 0.75

const matrix = new Matrix4()
const offset = new Matrix4()
const position = new Vector3()
const rotation = new Vector3()
const from = new Vector3()
const to = new Vector3()
const size = new Vector3()
const quaternion = new Quaternion()
const euler = new Euler()
const color = new Color()
const UP = new Vector3(0, 1, 0)
const HIDDEN = new Matrix4().makeScale(0, 0, 0)

interface StackViewProps {
  simulationRef: RefObject<PanelSimulation | null>
  theme: Theme
  shape: StackShape
  /** Section keahlian sedang terbuka. */
  open: boolean
}

/** Dek, badan ubin, dan penghubung stack. Kaca dan nama ubinnya adalah panel skill di panels/view.tsx. */
export function StackView({ simulationRef, theme, shape, open }: StackViewProps) {
  const plan = useMemo(() => createStackPlan(shape), [shape])
  const shapes = useMemo(() => {
    const plate = new ShapeGeometry(createRoundedRect(plan.width - 0.05, plan.height - 0.05, 0.11), 6)
    const { position: points, uv } = plate.attributes
    for (let i = 0; i < points.count; i++) {
      uv.setXY(i, points.getX(i) / plan.width + 0.5, points.getY(i) / plan.height + 0.5)
    }
    plate.translate(0, 0, DECK_THICKNESS / 2 + 0.002)
    const edge = new PlaneGeometry(plan.width - 0.34, EDGE_HEIGHT)
    edge.rotateX(Math.PI / 2)
    edge.translate(0, -plan.height / 2 - 0.003, 0)
    // Sedikit lebih kecil dari kacanya, jadi yang terlihat hanya garis cahaya di bawah tepinya.
    const body = createSlab({ width: 0.975, height: 0.395, depth: TILE_BODY, corner: 0.045, bevel: 0.01 })
    body.translate(0, 0, -PANEL_DEPTH / 2 - TILE_BODY / 2)
    return {
      slab: createSlab({ width: plan.width, height: plan.height, depth: DECK_THICKNESS, corner: 0.13, bevel: 0.022 }),
      plate,
      edge,
      body,
      post: new CylinderGeometry(POST_RADIUS, POST_RADIUS, 1, 10),
    }
  }, [plan])
  useEffect(() => () => Object.values(shapes).forEach((shape) => shape.dispose()), [shapes])

  const prints = useMemo(
    () =>
      STACK_LAYERS.map((layer, deck) => ({
        deck: createDeckTexture(plan, deck, STUDIO_PALETTES[theme], SKILL_TONES[theme][layer].rest),
        glow: createGlowTexture(plan, deck, layer),
        edge: createEdgeTexture(plan.width - 0.34, EDGE_HEIGHT, layer, skills.filter((skill) => skill.layer === layer).length),
      })),
    [plan, theme],
  )
  useEffect(() => () => prints.forEach((print) => Object.values(print).forEach((texture) => texture.dispose())), [prints])
  const haloTexture = useMemo(() => createHaloTexture(), [])
  useEffect(() => () => haloTexture.dispose(), [haloTexture])

  const colors = useMemo(() => {
    const palette = STUDIO_PALETTES[theme]
    return {
      layers: STACK_LAYERS.map((layer) => ({
        rest: new Color(SKILL_TONES[theme][layer].rest),
        lit: new Color(SKILL_TONES[theme][layer].lit),
        deep: new Color(palette.graphite).lerp(toTileColor(SKILL_TONES[theme][layer].rest), 0.5),
        body: toTileColor(SKILL_TONES[theme][layer].rest),
      })),
      accent: new Color(palette.accent),
      metal: new Color(palette.metal).lerp(new Color(palette.graphite), 0.45),
    }
  }, [theme])

  const root = useRef<Group>(null)
  const decks = useRef<(Group | null)[]>([])
  const plates = useRef<(MeshStandardMaterial | null)[]>([])
  const edges = useRef<(MeshBasicMaterial | null)[]>([])
  const blockers = useRef<(Mesh | null)[]>([])
  const bodies = useRef<InstancedMesh>(null)
  const posts = useRef<InstancedMesh>(null)
  const beads = useRef<InstancedMesh>(null)
  const halo = useRef<Mesh>(null)
  const haloLight = useRef<MeshBasicMaterial>(null)

  // Warna per ubin mengubah shadernya, jadi harus ada sebelum disiapkan.
  useLayoutEffect(() => {
    bodies.current?.setColorAt(0, color)
  }, [shapes])
  usePrepared(root, open)

  useFrame((_, delta) => {
    const world = simulationRef.current
    if (!world || !root.current) return
    const { stack } = world
    const locked = skills.some((_skill, index) => world.readLock(index) > 0)
    root.current.visible = stack.visible || locked
    if (!root.current.visible) {
      blockers.current.forEach((blocker) => blocker?.position.set(0, 1000, 0))
      return
    }

    STACK_LAYERS.forEach((_layer, index) => {
      const deck = decks.current[index]
      const blocker = blockers.current[index]
      if (!deck || !blocker) return
      const scale = stack.readDeck(index, position, rotation)
      deck.visible = scale > 0
      if (scale > 0) {
        deck.position.copy(position)
        deck.rotation.set(rotation.x, rotation.y, rotation.z)
        deck.scale.setScalar(scale)
      }
      blocker.position.copy(scale > 0 ? position : from.set(0, 1000, 0))
      blocker.rotation.copy(deck.rotation)
      blocker.scale.setScalar(scale || 1)
      const light = stack.readLight(index)
      const plate = plates.current[index]
      if (plate) plate.emissiveIntensity = MathUtils.lerp(0.3, 1.25, light)
      edges.current[index]?.color.copy(colors.layers[index].rest).multiplyScalar(MathUtils.lerp(0.55, 1.15, light))
    })

    if (bodies.current) {
      skills.forEach((_skill, index) => {
        const lock = world.readLock(index)
        if (lock <= 0) {
          bodies.current?.setMatrixAt(index, HIDDEN)
          return
        }
        const scale = world.readBody(index, position, rotation)
        matrix.compose(position, quaternion.setFromEuler(euler.set(rotation.x, rotation.y, rotation.z)), size.setScalar(scale))
        // Panel menebal menjadi ubin selagi mendekati deknya.
        offset.makeScale(1, 1, lock)
        bodies.current?.setMatrixAt(index, matrix.multiply(offset))
        const deck = stack.deckOf(index)
        const { deep, body, lit } = colors.layers[deck]
        color.lerpColors(deep, body, stack.readLight(deck)).lerp(lit, world.isActive(index) ? 0.8 : 0)
        bodies.current?.setColorAt(index, color)
      })
      bodies.current.instanceMatrix.needsUpdate = true
      if (bodies.current.instanceColor) bodies.current.instanceColor.needsUpdate = true
    }

    for (let i = 0; i < POSTS; i++) {
      const upper = Math.floor(i / CORNERS.length)
      const [sideX, sideY] = CORNERS[i % CORNERS.length]
      const x = sideX * (plan.width / 2 - 0.062)
      const y = sideY * (plan.height / 2 - 0.062)
      stack.readPoint(upper, x, y, -DECK_THICKNESS / 2, from)
      stack.readPoint(upper + 1, x, y, DECK_THICKNESS / 2, to)
      const scale = stack.readDeck(upper + 1, position, rotation)
      if (scale === 0 || !stack.readDeck(upper, position, rotation)) {
        posts.current?.setMatrixAt(i, HIDDEN)
        beads.current?.setMatrixAt(i, HIDDEN)
        continue
      }
      size.subVectors(from, to)
      const length = size.length()
      quaternion.setFromUnitVectors(UP, size.divideScalar(length || 1))
      posts.current?.setMatrixAt(i, matrix.compose(position.lerpVectors(from, to, 0.5), quaternion, size.set(scale, length, scale)))
      // Cahaya kecil turun pelan; setelah ubin dipilih, satu cahaya terang berlari ke dek terbawah.
      const run = (stack.pulseAge / PULSE_TIME) * (STACK_LAYERS.length - 1) - upper
      const running = run >= 0 && run <= 1
      const share = running ? run : (stack.clock * 0.22 + upper * 0.5 + (i % CORNERS.length) * 0.17) % 1
      const span = Math.min(running ? 0.5 : 0.16, length)
      const center = MathUtils.clamp(share * length, span / 2, Math.max(length - span / 2, span / 2)) / (length || 1)
      const girth = scale * (running ? 2.1 : 1.3)
      beads.current?.setMatrixAt(i, matrix.compose(position.lerpVectors(from, to, center), quaternion, size.set(girth, span, girth)))
    }
    if (posts.current) posts.current.instanceMatrix.needsUpdate = true
    if (beads.current) beads.current.instanceMatrix.needsUpdate = true

    const active = world.activeTile
    if (halo.current && haloLight.current) {
      const strength = active >= 0 && world.readLock(active) === 1 ? 0.75 : 0
      haloLight.current.opacity = MathUtils.damp(haloLight.current.opacity, strength, 10, Math.min(delta, 0.1))
      halo.current.visible = haloLight.current.opacity > 0.01
      const slot = active >= 0 ? stack.plan?.slots[active] : undefined
      if (slot && haloLight.current.alphaMap) {
        halo.current.scale.setScalar(stack.readDeck(slot.deck, position, rotation))
        halo.current.rotation.set(rotation.x, rotation.y, rotation.z)
        stack.readPoint(slot.deck, 0, 0, 0.004, halo.current.position)
        // Bidangnya seukuran dek, jadi cahayanya tidak pernah melewati tepi; yang digeser gambarnya.
        const { repeat, offset: shift } = haloLight.current.alphaMap
        repeat.set(plan.width / HALO.width, plan.height / HALO.height)
        shift.set(0.5 - (slot.x / plan.width + 0.5) * repeat.x, 0.5 - (slot.y / plan.height + 0.5) * repeat.y)
        haloLight.current.color.copy(colors.layers[slot.deck].lit)
      }
    }
  })

  // Dek menutupi ubin di bawahnya: hanya benda terdepan yang bereaksi.
  const block = (event: ThreeEvent<PointerEvent | MouseEvent>) => event.stopPropagation()

  return (
    <>
      <group ref={root} visible={false}>
        {STACK_LAYERS.map((layer, index) => (
          <group key={layer} ref={(group) => void (decks.current[index] = group)}>
            <mesh geometry={shapes.slab} castShadow receiveShadow>
              <meshStandardMaterial color={colors.metal} roughness={0.42} metalness={0.45} />
            </mesh>
            <mesh geometry={shapes.plate} receiveShadow>
              <meshStandardMaterial
                ref={(material) => void (plates.current[index] = material)}
                map={prints[index].deck}
                emissiveMap={prints[index].glow}
                emissive={colors.layers[index].rest}
                roughness={0.55}
                metalness={0.2}
              />
            </mesh>
            <mesh geometry={shapes.edge}>
              <meshBasicMaterial
                ref={(material) => void (edges.current[index] = material)}
                alphaMap={prints[index].edge}
                transparent
                depthWrite={false}
              />
            </mesh>
          </group>
        ))}
        <instancedMesh ref={bodies} args={[shapes.body, undefined, skills.length]} castShadow receiveShadow frustumCulled={false}>
          <meshStandardMaterial roughness={0.36} metalness={0.3} />
        </instancedMesh>
        <instancedMesh ref={posts} args={[shapes.post, undefined, POSTS]} castShadow frustumCulled={false}>
          <meshStandardMaterial color={colors.accent} roughness={0.35} metalness={0.4} />
        </instancedMesh>
        <instancedMesh ref={beads} args={[shapes.post, undefined, POSTS]} frustumCulled={false}>
          <meshBasicMaterial color={SKILL_TONES[theme].frontend.lit} />
        </instancedMesh>
        <mesh ref={halo} geometry={shapes.plate} visible={false} renderOrder={1}>
          <meshBasicMaterial ref={haloLight} alphaMap={haloTexture} transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
      {STACK_LAYERS.map((layer, index) => (
        <mesh
          key={layer}
          ref={(mesh) => void (blockers.current[index] = mesh)}
          visible={false}
          position-y={1000}
          onPointerMove={block}
          onPointerDown={block}
          onClick={block}
        >
          <boxGeometry args={[plan.width, plan.height, DECK_THICKNESS]} />
        </mesh>
      ))}
    </>
  )
}
