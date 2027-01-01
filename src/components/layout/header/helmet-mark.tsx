import { useEffect, useRef } from 'react'

/** Sejauh ini mata bisa melirik, dalam satuan gambar. Kotaknya 32x32. */
const LOOK_X = 2
const LOOK_Y = 1.3
/** Pointer sejauh ini, dalam px, sudah dilirik penuh. */
const LOOK_RANGE = 420

interface HelmetMarkProps {
  /** Mata mengikuti pointer dan sesekali berkedip. */
  alive: boolean
  className: string
}

/**
 * Tanda situs: helm Arka yang disederhanakan. Matanya menjadi </> saat induknya, .site-logo, disorot atau difokus;
 * lihat header.css. Versi 16px-nya ada di public/favicon.svg.
 */
export function HelmetMark({ alive, className }: HelmetMarkProps) {
  const mark = useRef<SVGSVGElement>(null)
  const eyes = useRef<SVGGElement>(null)

  useEffect(() => {
    const target = eyes.current
    if (!alive || !target) return
    let frame = 0
    const look = ({ clientX, clientY, pointerType }: PointerEvent) => {
      if (pointerType !== 'mouse' || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const box = mark.current?.getBoundingClientRect()
        if (!box) return
        const dx = clientX - box.left - box.width / 2
        const dy = clientY - box.top - box.height / 2
        const reach = Math.min(1, Math.hypot(dx, dy) / LOOK_RANGE) / (Math.hypot(dx, dy) || 1)
        target.style.transform = `translate(${(dx * reach * LOOK_X).toFixed(2)}px, ${(dy * reach * LOOK_Y).toFixed(2)}px)`
      })
    }
    window.addEventListener('pointermove', look, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', look)
      target.style.transform = ''
    }
  }, [alive])

  return (
    <svg ref={mark} viewBox="0 0 32 32" aria-hidden="true" data-alive={alive || undefined} className={`helmet ${className}`}>
      {/* Modul di kedua telinga, tempurung dengan sambungannya, kaca, lalu cincin leher bergaris tembaga. */}
      <rect className="helmet-metal" x="0.6" y="12" width="5" height="8" rx="1.8" />
      <rect className="helmet-metal" x="26.4" y="12" width="5" height="8" rx="1.8" />
      <path className="helmet-shell" d="M16 1.5c7.7 0 13 5.4 13 13.2 0 4.9-1.7 8.9-4.5 11.8h-17C4.7 23.6 3 19.6 3 14.7 3 6.9 8.3 1.5 16 1.5Z" />
      <path className="helmet-seam" d="M16 1.8v5" />
      <rect className="helmet-visor" x="5.6" y="8.3" width="20.8" height="14" rx="6" />
      <path className="helmet-shine" d="M8.9 12.8c.5-1.3 1.5-2.1 3-2.3" />
      <rect className="helmet-metal" x="5" y="25.3" width="22" height="5.4" rx="2.2" />
      <path className="helmet-copper" d="M7.5 28h17" />
      <g ref={eyes} className="helmet-look">
        <g className="helmet-eyes">
          <rect x="9.7" y="13.1" width="4.5" height="4.8" rx="2.2" />
          <rect x="17.8" y="13.1" width="4.5" height="4.8" rx="2.2" />
        </g>
        <path className="helmet-code" d="m12.3 12.8-3 2.8 3 2.8M19.7 12.8l3 2.8-3 2.8M17.2 12.2l-2.4 6.8" />
      </g>
    </svg>
  )
}
