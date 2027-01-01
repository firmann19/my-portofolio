import { useEffect, useRef, type CSSProperties } from 'react'
import { SKILL_TONES } from '@/config/studio'
import type { Theme } from '@/config/theme'
import { useMediaQuery } from '@/hooks/use-media-query'
import { trackCursor } from './track-cursor'
import './cursor.css'

/**
 * Cincin tipis yang melayang mengikuti kursor asli, dan menjadi bingkai tombol yang ditunjuk. Hanya hiasan: tidak ada
 * di HTML hasil build, di layar sentuh, maupun saat pengunjung meminta gerakan dikurangi.
 */
export function Cursor({ theme, reducedMotion }: { theme: Theme; reducedMotion: boolean }) {
  const mouse = useMediaQuery('(hover: hover) and (pointer: fine)')
  const ring = useRef<HTMLDivElement>(null)
  const shown = mouse && !reducedMotion

  useEffect(() => (shown && ring.current ? trackCursor(ring.current) : undefined), [shown])

  if (!shown) return null
  // Kartunya gelap di kedua tema, jadi dipakai warna lapisan yang lebih terang.
  const tones = SKILL_TONES[theme]
  const colors = {
    '--frontend': tones.frontend.lit,
    '--backend': tones.backend.lit,
    '--database': tones.database.lit,
  } as CSSProperties
  return <div ref={ring} aria-hidden="true" className="cursor-ring" style={colors} />
}
