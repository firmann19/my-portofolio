import { useLayoutEffect } from 'react'

const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Tautan dari halaman lain, misalnya /#projects, dibuka sebelum bagiannya dirender, jadi browser tidak menemukannya.
 * Halaman dibawa ke sana begitu tampil, dan sekali lagi setelah font selesai dimuat. Setelah pengunjung mulai bergerak
 * sendiri, atau saat ia kembali dan memuat ulang, posisinya tidak disentuh.
 */
export function useHashLanding() {
  useLayoutEffect(() => {
    const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    const target = entry?.type === 'navigate' ? document.getElementById(location.hash.slice(1)) : null
    if (!target) return

    let active = true
    const stop = () => {
      active = false
      INPUTS.forEach((type) => window.removeEventListener(type, stop))
      window.removeEventListener('load', land)
    }
    const land = () => {
      if (active) target.scrollIntoView({ block: 'start', behavior: 'instant' })
    }

    INPUTS.forEach((type) => window.addEventListener(type, stop, { passive: true }))
    window.addEventListener('load', land)
    land()
    void document.fonts.ready.then(land)
    return stop
  }, [])
}
