import { useThree } from '@react-three/fiber'
import { useEffect, type RefObject } from 'react'
import { readSceneScroll } from '@/stores/scene-scroll'
import type { Hold } from '../figure/types'

/** Ukuran potongan gambar di sekitar jarinya, dari ukuran Arka. */
const WIDE = 0.24
const TALL = 0.46
/** Potongannya berhenti di antara telunjuk dan jempol: jempolnya memegang dari balik jendela. */
const CUT = { inner: 0.58, edge: 0.74 }

interface GripOverlayProps {
  /** Titik di tepi jendela yang digenggam, dalam px di layar saat section-nya diam. */
  x: number
  y: number
  /** Tangannya memegang dari samping. Yang bertumpu di atas tidak menutupi jendela. */
  open: boolean
  /** Ukuran satu satuan Arka, dalam px. */
  unit: number
  holdRef: RefObject<Hold>
}

/**
 * Kanvas berada di belakang halaman, jadi jendela proyek menutupi jari Arka. Potongan kecil di kiri tepi jendela
 * disalin ke depan halaman setelah tiap frame digambar, sehingga jarinya tampak memegang tepinya. Tidak ada adegan
 * kedua, dan potongannya tidak menerima klik.
 */
export function GripOverlay({ x, y, open, unit, holdRef }: GripOverlayProps) {
  const get = useThree((state) => state.get)

  useEffect(() => {
    if (!open) return
    const { scene, gl: renderer } = get()
    const sheet = document.createElement('canvas')
    const context = sheet.getContext('2d')
    if (!context) return
    const width = Math.ceil(unit * WIDE)
    const height = Math.ceil(unit * TALL)
    const left = Math.round(x) - width
    sheet.setAttribute('aria-hidden', 'true')
    // Di atas isi halaman, di bawah header.
    sheet.style.cssText = `position:fixed;left:${left}px;top:0;width:${width}px;height:${height}px;z-index:10;pointer-events:none;visibility:hidden`
    document.body.append(sheet)

    const copy = () => {
      const top = Math.round(y + readSceneScroll().projects - height / 2)
      const shown = holdRef.current.amount > 0 && top + height > 0 && top < window.innerHeight
      sheet.style.visibility = shown ? 'visible' : 'hidden'
      if (!shown) return
      const ratio = renderer.getPixelRatio()
      const [wide, tall] = [Math.round(width * ratio), Math.round(height * ratio)]
      if (sheet.width !== wide || sheet.height !== tall) {
        sheet.width = wide
        sheet.height = tall
        // Dipotong di dalam kanvasnya, bukan dengan CSS, supaya halaman tidak menyusun lapisan tambahan.
        context.beginPath()
        context.moveTo(0, 0)
        context.lineTo(wide, 0)
        context.lineTo(wide, tall * CUT.edge)
        context.lineTo(0, tall * CUT.inner)
        context.clip()
      }
      context.clearRect(0, 0, wide, tall)
      context.drawImage(renderer.domElement, left * ratio, top * ratio, width * ratio, height * ratio, 0, 0, wide, tall)
      sheet.style.transform = `translateY(${top}px)`
    }
    const before = scene.onAfterRender
    scene.onAfterRender = copy
    return () => {
      scene.onAfterRender = before
      sheet.remove()
    }
  }, [get, x, y, open, unit, holdRef])
  return null
}
