import { useCallback, useEffect, useState } from 'react'

/** Mouse yang bergeser kurang dari ini, dalam px, dianggap diam. Rodanya sering menggoyang mouse sedikit. */
export const REST_RADIUS = 6
/** Selama ini, dalam ms, setelah guliran terakhir, halamannya masih dianggap bergulir. */
const SCROLL_REST = 150
/** Ekor guliran halus bergerak kurang dari ini, dalam px, di tiap langkah dan tidak lagi terasa sebagai gerakan. */
const SCROLL_STEP = 3

/**
 * true setelah pointer sungguh digerakkan atau ditekan; kembali false begitu halaman bergulir. Benda yang
 * lewat di bawah mouse yang diam bukan pilihan pengunjung, jadi selama menggulir posisi gulirlah yang menentukan.
 */
export function usePointerLeads(): [boolean, () => void] {
  const [leads, setLeads] = useState(false)

  useEffect(() => {
    let rest: { x: number; y: number } | null = null
    let scrolledAt = -Infinity
    let scrolledTo = window.scrollY
    const scroll = () => {
      if (Math.abs(window.scrollY - scrolledTo) < SCROLL_STEP) return
      scrolledTo = window.scrollY
      scrolledAt = performance.now()
      rest = null
      setLeads(false)
    }
    const move = ({ clientX: x, clientY: y }: PointerEvent) => {
      if (performance.now() - scrolledAt < SCROLL_REST) return
      rest ??= { x, y }
      if (Math.hypot(x - rest.x, y - rest.y) > REST_RADIUS) setLeads(true)
    }
    const press = () => setLeads(true)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', press, { passive: true })
    return () => {
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
    }
  }, [])

  return [leads, useCallback(() => setLeads(false), [])]
}
