import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { MathUtils, Vector3, type Group } from 'three'
import { readSceneScroll } from '@/stores/scene-scroll'
import type { FigurePlace, Hold, VanishState } from '../figure/types'
import type { Composition, ScrollKey } from '../layout/composition'
import { shiftOf } from './scroll-shift'

interface StandDriverProps {
  standRef: RefObject<Group | null>
  place: FigurePlace
  /** Bagian halaman yang diikuti Arka saat digulir, dan satuan dunia per piksel. */
  scroll: ScrollKey | null
  pixel: number
  grip: Composition['grip']
  holdRef: RefObject<Hold>
  vanish: RefObject<VanishState>
  reducedMotion: boolean
}

interface FigureStandProps extends StandDriverProps {
  onHover: (hovering: boolean) => void
  children: ReactNode
}
/** Jendela yang lebih pudar dari ini dilepas, supaya Arka tidak memegang udara. */
const WINDOW_SHOWN = 0.4

/** Membawa Arka ke tempatnya di tiap section dengan pegas teredam, jadi bisa disela kapan saja. */
function StandDriver({ standRef, place, scroll, pixel, grip, holdRef, vanish, reducedMotion }: StandDriverProps) {
  const lastGrip = useRef<Composition['grip']>(null)
  const velocity = useRef(new Vector3())
  const started = useRef(false)
  /** Geseran gulir yang sudah termasuk di letak Arka sekarang. */
  const shifted = useRef({ scroll, by: 0 })

  // Tanpa gerakan hanya ada satu frame per perubahan, jadi Arka harus sudah di tempatnya sebelum pandangannya dihitung.
  useLayoutEffect(() => {
    if (!reducedMotion) return
    standRef.current?.position.set(place.x, place.y + shiftOf(scroll, pixel, place.z), place.z)
    standRef.current?.scale.setScalar(place.scale)
  }, [standRef, place, scroll, pixel, reducedMotion])

  useFrame((_, delta) => {
    const stand = standRef.current
    if (!stand) return
    const { phase, amount } = vanish.current
    const by = shiftOf(scroll, pixel, place.z)
    const goalY = place.y + by
    const hold = holdRef.current
    hold.ready = grip !== null && readSceneScroll().projectsShown > WINDOW_SHOWN
    if (grip) lastGrip.current = grip
    if (lastGrip.current) {
      // Talinya masih digulung sesaat setelah Arka pergi, jadi klipnya tetap ikut tergulir bersama jendelanya.
      const { x, y, clipY, from } = lastGrip.current
      const shift = shiftOf('projects', pixel, 0)
      hold.from = from
      hold.tied = clipY !== null
      hold.grip.set(x, y + shift, 0)
      hold.clip.set(x, (clipY ?? y) + shift, 0)
    }
    // Ikut tergulir tanpa pegas. Saat acuannya berganti, Arka berangkat dari tempatnya sekarang.
    if (shifted.current.scroll === scroll) stand.position.y += by - shifted.current.by
    shifted.current = { scroll, by }
    // Selama hilang, Arka langsung berada di tujuannya tanpa terlihat bergeser.
    if (reducedMotion || !started.current || amount === 1) {
      started.current = true
      velocity.current.setScalar(0)
      stand.position.set(place.x, goalY, place.z)
      stand.scale.setScalar(place.scale)
      return
    }
    // Badan yang sedang terurai diam di tempat; serpihannya yang pindah.
    if (phase === 'leaving') {
      velocity.current.setScalar(0)
      return
    }
    // Pegas dihitung dalam langkah kecil supaya stabil saat frame lambat.
    const time = Math.min(delta, 0.1)
    const steps = Math.max(1, Math.ceil(time / 0.008))
    const step = time / steps
    const speed = velocity.current
    for (let i = 0; i < steps; i++) {
      speed.x += ((place.x - stand.position.x) * 42 - speed.x * 12.4) * step
      speed.y += ((goalY - stand.position.y) * 42 - speed.y * 12.4) * step
      stand.position.x += speed.x * step
      stand.position.y += speed.y * step
    }
    stand.position.z = MathUtils.damp(stand.position.z, place.z, 6, time)
    stand.scale.setScalar(MathUtils.damp(stand.scale.x, place.scale, 6, time))
  })

  return null
}

/** Arka menghalangi panel di belakangnya: hanya objek terdepan yang bereaksi. */
export function FigureStand({ onHover, children, ...driver }: FigureStandProps) {
  const { standRef } = driver
  return (
    <group
      ref={standRef}
      onPointerMove={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
    >
      {/* Dipasang sebelum Arka, supaya tangannya dihitung dari letaknya pada frame yang sama. */}
      <StandDriver {...driver} />
      {children}
    </group>
  )
}
