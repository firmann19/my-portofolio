import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'
import { Vector3, type Group } from 'three'
import { readSceneScroll } from '@/stores/scene-scroll'
import type { Craft } from '../craft/craft'
import type { FigureFragments } from '../figure/fragments/fragments'
import type { Composition, LiftRoom } from '../layout/composition'
import type { ChangeCue } from '../panels/change-cue'
import type { PanelSimulation } from '../panels/simulation'
import { atDepth, WORLD_HEIGHT } from '../shared/camera'

interface SimulationDriverProps {
  simulationRef: RefObject<PanelSimulation | null>
  lookTargetRef: RefObject<Vector3 | null>
  fragments: FigureFragments
  cue: ChangeCue
  craft: Craft
  liftedRef: RefObject<Group | null>
  lift: Composition['lift']
  pixel: number
  reading: Composition['reading']
  reducedMotion: boolean
}

/** Dipasang paling awal, supaya panel dan serpihan maju dulu sebelum posisinya dibaca yang lain. */
export function SimulationDriver({
  simulationRef,
  lookTargetRef,
  fragments,
  cue,
  craft,
  liftedRef,
  lift,
  pixel,
  reading,
  reducedMotion,
}: SimulationDriverProps) {
  const lookPoint = useRef(new Vector3())
  const recheck = useRef(0)
  useFrame(({ events }, delta) => {
    const world = simulationRef.current
    if (!world) return
    world.setScroll(readSceneScroll())
    if (liftedRef.current) standOnFooter(liftedRef.current, lift, pixel)
    if (reducedMotion) {
      world.settle()
      fragments.reset()
    } else {
      world.advance(delta)
      fragments.advance(delta)
      cue.advance(Math.min(delta, 0.1))
      // Tanpa event baru, R3F tidak tahu panel di bawah pointer yang diam sudah berganti.
      recheck.current += delta
      if (recheck.current > 0.1 && world.hoverMayChange()) {
        recheck.current = 0
        events.update?.()
      }
    }
    if (cue.glancing && reading && !world.isGrabbing()) {
      lookTargetRef.current = lookPoint.current.set(reading.x, reading.y, 0)
    } else {
      const onCraft = craft.readFocus(lookPoint.current)
      if (onCraft) liftedRef.current?.localToWorld(lookPoint.current)
      const focused = onCraft || world.readFocus(lookPoint.current)
      lookTargetRef.current = focused ? lookPoint.current : null
    }
  })
  return null
}

/** Tinggi footer di layar lebar, dalam px. Selama footer naik setinggi ini, Arka turun sampai bertemu garisnya. */
const FOOTER_HEIGHT = 100

/**
 * Garis atas footer mengangkat Arka begitu menyentuh kakinya. Karyanya ikut naik selama masih ada ruang di bawah
 * header; sisanya didapat dengan mengecilkan keduanya bersama-sama. Tanpa pegas, jadi seirama dengan halaman.
 */
function standOnFooter(group: Group, lift: LiftRoom | null, pixel: number) {
  const { footer } = readSceneScroll()
  if (!lift || footer === 0) {
    group.position.setScalar(0)
    group.scale.setScalar(1)
    return
  }
  // Semua dalam px dari tepi bawah layar: kaki Arka saat footer belum terlihat, lalu kakinya sekarang.
  const rest = (lift.floor / atDepth(1, lift.toe) + WORLD_HEIGHT / 2) / pixel
  const lowering = lift.lowers ? (Math.max(rest - FOOTER_HEIGHT, 0) * footer) / FOOTER_HEIGHT : 0
  const feet = Math.max(footer, rest - lowering)
  const rise = atDepth((feet - rest) * pixel, lift.toe)
  const top = Math.min(lift.top + rise, Math.max(lift.limit, lift.top))
  const scale = Math.max((top - lift.floor - rise) / (lift.top - lift.floor), 0.1)
  group.scale.setScalar(scale)
  group.position.set(lift.x * (1 - scale), top - lift.top * scale, 0)
}
