import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import {
  Color,
  MathUtils,
  Vector3,
  type CanvasTexture,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type MeshLambertMaterial,
  type MeshStandardMaterial,
} from 'three'
import { PANEL_INKS, SKILL_TONES, STUDIO_PALETTES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { skills, type Skill, type SkillLayer } from '@/data/portfolio'
import { toTileColor } from '../shared/colors'
import type { PanelSize } from '../shared/slab'
import type { ChangeCue } from './change-cue'
import { createPanelGeometry, type PanelGeometry } from './geometry'
import type { PanelSimulation } from './simulation'
import { createGlassTexture, createMarkTexture, createNameTexture, createSheenTexture, createTileNameTexture, fitNameSize } from './textures'
import type { PanelHandlers } from './use-panel-interaction'

const LAYERS: SkillLayer[] = ['frontend', 'backend', 'database']
/** Panel yang sudah sekecil ini tidak perlu digambar. */
const HIDDEN_SCALE = 0.02
/** Meredam cahaya adegan, supaya warna di layar mendekati warna grafit di palet. */
const GLASS_TINT = '#dfe4ee'
/** Cahaya saat isi halaman berganti: lebih redup dan lebih pelan daripada panel yang dipilih. */
const CUE_LIGHT = 0.6
const CUE_SPEED = 5
/** Warna kelompok di permukaan ubin stack: dek yang tidak dibaca, dan yang dibaca. */
const TILE_TINT = { dim: 0.24, lit: 0.78 }

interface PanelsProps {
  simulationRef: RefObject<PanelSimulation | null>
  size: PanelSize
  theme: Theme
  activeSkillId: string | null
  /** Panel yang menyala berurutan saat isi halaman berganti. */
  showcase: readonly number[]
  cue: ChangeCue
  /** Cahaya panel itu setelah urutannya selesai: 0 sampai 1. */
  restLight: number
  reducedMotion: boolean
  handlers: PanelHandlers
}

/** 14 panel kaca gelap yang seragam. Kelompoknya dibedakan oleh tanda kode dan satu garis warna. */
export function Panels({
  simulationRef,
  size,
  theme,
  activeSkillId,
  showcase,
  cue,
  restLight,
  reducedMotion,
  handlers,
}: PanelsProps) {
  const { width, height, depth } = size
  const geometry = useMemo(() => createPanelGeometry({ width, height, depth }), [width, height, depth])
  useEffect(() => () => Object.values(geometry).forEach((part) => part.dispose()), [geometry])

  const prints = useMemo(() => {
    const panel = { width, height, depth }
    const fontSize = fitNameSize(skills.map(({ name }) => name), panel)
    const marks = LAYERS.map((layer) => [layer, createMarkTexture(layer, panel)] as const)
    return {
      names: skills.map(({ name }) => createNameTexture(name, panel, fontSize)),
      tileNames: skills.map(({ name }) => createTileNameTexture(name, panel, fontSize)),
      marks: Object.fromEntries(marks) as Record<SkillLayer, CanvasTexture>,
    }
  }, [width, height, depth])
  useEffect(
    () => () => [...prints.names, ...prints.tileNames, ...Object.values(prints.marks)].forEach((texture) => texture.dispose()),
    [prints],
  )

  const sheen = useMemo(() => createSheenTexture({ width, height, depth }), [width, height, depth])
  useEffect(() => () => sheen.dispose(), [sheen])
  const glass = useMemo(() => createGlassTexture({ width, height, depth }, STUDIO_PALETTES[theme]), [width, height, depth, theme])
  useEffect(() => () => glass.dispose(), [glass])

  return skills.map((skill, index) => (
    <Panel
      key={skill.id}
      index={index}
      skill={skill}
      simulationRef={simulationRef}
      size={size}
      geometry={geometry}
      glass={glass}
      sheen={sheen}
      name={prints.names[index]}
      tileName={prints.tileNames[index]}
      mark={prints.marks[skill.layer]}
      theme={theme}
      active={skill.id === activeSkillId}
      cueRank={showcase.indexOf(index)}
      cue={cue}
      restLight={restLight}
      reducedMotion={reducedMotion}
      handlers={handlers}
    />
  ))
}

interface PanelProps {
  index: number
  skill: Skill
  simulationRef: RefObject<PanelSimulation | null>
  size: PanelSize
  geometry: PanelGeometry
  glass: CanvasTexture
  sheen: CanvasTexture
  name: CanvasTexture
  tileName: CanvasTexture
  mark: CanvasTexture
  theme: Theme
  active: boolean
  /** Urutan menyala saat isi halaman berganti, atau -1. */
  cueRank: number
  cue: ChangeCue
  /** Cahaya panel itu setelah urutannya selesai: 0 sampai 1. */
  restLight: number
  reducedMotion: boolean
  handlers: PanelHandlers
}

function Panel({
  index,
  skill,
  simulationRef,
  size: { width, height },
  geometry,
  glass,
  sheen,
  name,
  tileName,
  mark,
  theme,
  active,
  cueRank,
  cue,
  restLight,
  reducedMotion,
  handlers,
}: PanelProps) {
  const body = useRef<Group>(null)
  const hitArea = useRef<Mesh>(null)
  const frameSurface = useRef<MeshStandardMaterial>(null)
  const glassSurface = useRef<MeshLambertMaterial>(null)
  const nameInk = useRef<MeshBasicMaterial>(null)
  const markInk = useRef<MeshBasicMaterial>(null)
  const highlight = useRef(0)
  const position = useRef(new Vector3())
  const rotation = useRef(new Vector3())

  const colors = useMemo(() => {
    const { rest, lit } = SKILL_TONES[theme][skill.layer]
    const ink = PANEL_INKS[theme]
    return {
      metal: new Color(STUDIO_PALETTES[theme].metal),
      tone: new Color(rest),
      lit: new Color(lit),
      tile: toTileColor(rest),
      ink: new Color(ink.rest),
      inkLit: new Color(ink.lit),
    }
  }, [theme, skill.layer])

  useFrame((_, delta) => {
    const world = simulationRef.current
    if (!world || !body.current || !hitArea.current) return

    const scale = world.readBody(index, position.current, rotation.current)
    body.current.visible = scale > HIDDEN_SCALE
    body.current.position.copy(position.current)
    body.current.rotation.set(rotation.current.x, rotation.current.y, rotation.current.z)
    body.current.scale.setScalar(Math.max(scale, 0.001))
    hitArea.current.scale.setScalar(world.readHitArea(index, hitArea.current.position, rotation.current))
    hitArea.current.rotation.set(rotation.current.x, rotation.current.y, rotation.current.z)
    /** 0: panel lepas. 1: ubin di stack. */
    const tile = world.readLock(index)
    const deckLight = world.stack.readLight(world.stack.deckOf(index))

    const goal = active ? 1 : cue.isLit(cueRank) ? CUE_LIGHT : cueRank >= 0 ? restLight : 0
    const speed = cueRank >= 0 && !active ? CUE_SPEED : 12
    highlight.current = reducedMotion ? goal : MathUtils.damp(highlight.current, goal, speed, Math.min(delta, 0.1))
    const light = highlight.current
    if (frameSurface.current) {
      frameSurface.current.color.lerpColors(colors.metal, colors.lit, Math.max(light, tile * (0.35 + 0.4 * deckLight)))
      frameSurface.current.emissive.copy(colors.lit)
      frameSurface.current.emissiveIntensity = light * 0.65
    }
    // Tetangga ubin yang ditekan ikut berpendar saat riaknya lewat.
    const glow = tile === 1 ? world.stack.readGlow(index) : 0
    if (glassSurface.current) {
      glassSurface.current.emissive.lerpColors(colors.tone, colors.tile, tile)
      glassSurface.current.emissiveIntensity =
        light * (0.1 + 0.3 * tile) + glow * 0.45 + tile * MathUtils.lerp(TILE_TINT.dim, TILE_TINT.lit, deckLight)
    }
    if (nameInk.current) {
      nameInk.current.color.lerpColors(colors.ink, colors.inkLit, light)
      nameInk.current.alphaMap = tile > 0.5 ? tileName : name
    }
    // Di ubin yang berwarna, tanda kelompoknya dibuat lebih terang.
    markInk.current?.color.lerpColors(colors.tone, colors.lit, light).lerp(colors.inkLit, tile * 0.55)
  })

  const handleMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    // Sentuhan ditangani onClick, supaya menggulir halaman tidak ikut memilih panel.
    if (event.pointerType !== 'touch') handlers.enter(index)
  }
  const handleOut = (event: ThreeEvent<PointerEvent>) => {
    if (event.pointerType !== 'touch') handlers.leave()
  }
  const handleDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    handlers.press(index, event.nativeEvent)
  }
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    handlers.tap(index)
  }

  return (
    <>
      {/* Lebih tebal dari panelnya, supaya tetap mudah disentuh dari samping. */}
      <mesh
        ref={hitArea}
        visible={false}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        onPointerDown={handleDown}
        onClick={handleClick}
      >
        <boxGeometry args={[width * 1.05, height * 1.22, 0.3]} />
      </mesh>
      <group ref={body} visible={false}>
        <mesh geometry={geometry.frame} castShadow>
          <meshStandardMaterial ref={frameSurface} roughness={0.38} metalness={0.35} />
        </mesh>
        <mesh geometry={geometry.glass} receiveShadow>
          <meshLambertMaterial ref={glassSurface} map={glass} emissiveMap={sheen} color={GLASS_TINT} />
        </mesh>
        <mesh geometry={geometry.print} renderOrder={1}>
          <meshBasicMaterial ref={markInk} alphaMap={mark} transparent depthWrite={false} />
        </mesh>
        <mesh geometry={geometry.print} renderOrder={1}>
          <meshBasicMaterial ref={nameInk} alphaMap={name} transparent depthWrite={false} />
        </mesh>
      </group>
    </>
  )
}
