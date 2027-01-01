import { useFrame, useThree, type RenderCallback, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { SkinnedMesh, Vector3, type Group } from 'three'
import type { Theme } from '@/config/theme'
import type { SectionId } from '@/data/portfolio'
import { usePrepared } from '../shared/use-prepared'
import { FigurePanel } from './figure-panel'
import { sculptBody } from './model/body'
import type { EyeShape } from './model/eyes'
import { FigureMaterial } from './model/material'
import { createRig, HEAD_Y } from './model/skeleton'
import { addTouchShapes, dropTouchShapes } from './model/touch'
import { FigureMotion, type MotionInput } from './motion/motion'
import { Tether } from './motion/tether'
import type { FigureReaction, Hold, VanishState } from './types'
import { isPresent, useVisitor } from './use-visitor'

/**
 * Arka, astronot sekaligus developer rancangan sendiri. Wajahnya adalah kaca helm dengan dua mata yang berpendar.
 * Digambar di sekitar titik (0, 0, 0) dan menghadap +z.
 * Ukurannya muat dalam kotak lebar 1.5 x tinggi 3.2; puncak kepala di y = 1.6, telapak kaki di y = -1.6.
 * Posisi, putaran, dan skala di layar diatur oleh pemanggilnya.
 */
interface FigureProps {
  section: SectionId
  theme: Theme
  reducedMotion: boolean
  /** Bentuk matanya: dua kapsul, </>, atau tanda centang. */
  eyes: EyeShape
  /** Titik dunia yang dilihat Arka. null: ikuti pointer pengunjung. */
  lookTarget: RefObject<Vector3 | null>
  /** Reaksi terakhir, dibaca di useFrame supaya tidak memicu render. */
  reaction: RefObject<FigureReaction>
  /** Ditulis Arka tiap frame: titik dunia di telapak tangan kiri layarnya. */
  palm: RefObject<Vector3>
  holdRef: RefObject<Hold>
  onPoke: () => void
  vanish: RefObject<VanishState>
  /** Arka meminta adegan memulai efek terurai, setelah gerakan pembukanya selesai. */
  onVanish: () => void
}


/** Geseran pointer lebih dari ini berarti menyeret, bukan mengeklik. */
const CLICK_SLOP = 8
/** Dari pergelangan ke tengah telapak, sepanjang jari. */
const PALM_REACH = -0.11

/** Badan, bahan, dan gerak Arka. Dibuat sekali; ganti tema atau section hanya mengubah nilainya. */
function createFigure() {
  const rig = createRig()
  const material = new FigureMaterial()
  const mesh = new SkinnedMesh(sculptBody(rig), material.surface)
  mesh.add(rig.root)
  mesh.bind(rig.skeleton)
  mesh.customDepthMaterial = material.depth
  mesh.castShadow = true
  mesh.receiveShadow = true
  // Kotak batasnya tidak ikut pose; Arka selalu di layar selama kanvas tampil.
  mesh.frustumCulled = false
  // Klik diuji terhadap bentuk sederhana di model/touch.ts, bukan puluhan ribu segitiga.
  mesh.raycast = () => {}
  addTouchShapes(rig)
  return { rig, material, mesh, motion: new FigureMotion(rig), tether: new Tether() }
}

/** Dipasang sebelum panel, supaya panel membaca hasil gerakan dari frame yang sama. */
function MotionDriver({ onFrame }: { onFrame: RenderCallback }) {
  useFrame(onFrame)
  return null
}

export function Figure({
  section,
  theme,
  reducedMotion,
  eyes,
  lookTarget,
  reaction,
  palm,
  holdRef,
  onPoke,
  vanish,
  onVanish,
}: FigureProps) {
  const group = useRef<Group>(null)
  const shape = useRef<Group>(null)
  const rope = useRef<Group>(null)
  const { rig, material, mesh, motion, tether } = useMemo(() => createFigure(), [])
  const renderer = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)
  const visitor = useVisitor(!reducedMotion)
  const handled = useRef(reaction.current.count)
  const points = useMemo(
    () => ({ focus: new Vector3(), pointer: new Vector3(), visitor: new Vector3(), grip: new Vector3(), clip: new Vector3() }),
    [],
  )

  useLayoutEffect(() => {
    material.light(renderer)
    return () => {
      material.dispose()
      tether.dispose()
      mesh.geometry.dispose()
      rig.skeleton.dispose()
      dropTouchShapes(rig)
    }
  }, [renderer, material, mesh, rig, tether])
  useLayoutEffect(() => {
    material.paint(theme)
    tether.paint(theme)
  }, [material, tether, theme])
  usePrepared(rope, section === 'projects')
  // Pada mode "demand" sikap diam digambar ulang hanya saat ada yang berubah.
  useEffect(() => invalidate(), [invalidate, section, theme, eyes, reducedMotion])

  const animate: RenderCallback = ({ camera, viewport }, delta) => {
    if (!group.current || !shape.current) return
    const { phase, amount } = vanish.current
    group.current.updateWorldMatrix(true, false)
    const { focus, pointer, visitor: eye, grip, clip } = points
    const local = (point: Vector3) => group.current!.worldToLocal(point)
    const input: MotionInput = {
      section,
      eyes,
      vanish: vanish.current,
      focus: lookTarget.current ? local(focus.copy(lookTarget.current)) : null,
      pointer: null,
      visitor: local(camera.getWorldPosition(eye)),
      floatHold: holdRef.current.from,
      grip: holdRef.current.ready ? local(grip.copy(holdRef.current.grip)) : null,
    }

    if (reducedMotion) {
      handled.current = reaction.current.count
      motion.settle(input)
    } else {
      const { x, y } = visitor.current
      if (isPresent(visitor.current)) {
        input.pointer = local(pointer.set((x * viewport.width) / 2, (y * viewport.height) / 2, 0))
      }
      if (reaction.current.count !== handled.current) {
        handled.current = reaction.current.count
        if (phase === 'here') motion.react(reaction.current.kind)
      }
      if (motion.step(input, delta)) onVanish()
    }
    const { hand } = rig.arms[-1]
    hand.updateWorldMatrix(true, false)
    hand.localToWorld(palm.current.set(0, PALM_REACH, 0))
    rig.head.updateWorldMatrix(true, false)
    rig.head.worldToLocal(camera.getWorldPosition(eye)).y += HEAD_Y
    material.express(motion.look, motion.eyes, eye, motion.clock)
    material.dissolve(phase === 'here' ? 0 : amount)
    shape.current.visible = amount < 1
    holdRef.current.amount = motion.hold * (1 - amount)
    if (holdRef.current.tied) local(clip.copy(holdRef.current.clip))
    tether.update(rig.hips, { clip, reach: holdRef.current.tied ? motion.tied : 0, pull: motion.pull, shown: 1 - amount, time: motion.clock })
  }

  const poke = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (event.delta <= CLICK_SLOP && vanish.current.phase === 'here') onPoke()
  }

  return (
    <group ref={group}>
      <MotionDriver onFrame={animate} />
      <group ref={shape}>
        <primitive object={mesh} onClick={poke} />
        <group ref={rope}>
          <primitive object={tether.mesh} />
        </group>
        <FigurePanel panel={motion.panel} theme={theme} />
      </group>
    </group>
  )
}
