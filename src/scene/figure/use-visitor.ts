import { useEffect, useRef } from 'react'

/** Pointer yang diam selama ini dianggap sudah pergi, dan pandangan Arka kembali ke depan. */
const REST_AFTER = 6000

interface VisitorPointer {
  /** Letak di jendela, dari -1 sampai 1. */
  x: number
  y: number
  movedAt: number
}

export const isPresent = ({ movedAt }: VisitorPointer) => performance.now() - movedAt < REST_AFTER

/** Pointer di seluruh jendela, karena kanvasnya berada di belakang isi halaman. */
export function useVisitor(enabled: boolean) {
  const pointer = useRef<VisitorPointer>({ x: 0, y: 0, movedAt: -Infinity })
  useEffect(() => {
    if (!enabled) return
    const current = pointer.current
    const move = (event: PointerEvent) => {
      // Di layar sentuh hanya sentuhan yang dihitung, bukan guliran.
      if (event.pointerType === 'touch' && event.type === 'pointermove') return
      current.x = (event.clientX / window.innerWidth) * 2 - 1
      current.y = 1 - (event.clientY / window.innerHeight) * 2
      current.movedAt = performance.now()
    }
    const leave = () => {
      current.movedAt = -Infinity
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [enabled])
  return pointer
}
