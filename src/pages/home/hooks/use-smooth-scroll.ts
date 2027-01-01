import { gsap } from 'gsap'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useEffect } from 'react'
import { emitSmoothScroll } from '@/utils/scroll-frame'

/** Tombol yang menggulir halaman sendiri, atau memindahkan fokus ke tempat lain. */
const SCROLL_KEYS = new Set(['End', 'Home', 'PageDown', 'PageUp', 'Tab'])

let active: Lenis | null = null

/** Sisa jarak, dalam px, yang masih ditempuh halaman setelah roda mouse berhenti. */
export const remainingScroll = () => (active?.isScrolling === 'smooth' ? Math.abs(active.targetScroll - active.animatedScroll) : 0)

/** Meluncur pelan ke satu posisi. Roda mouse yang diputar di tengah jalan langsung mengambil alih. */
export function glideTo(top: number) {
  const distance = Math.abs(top - window.scrollY)
  active?.scrollTo(top, {
    duration: 0.45 + distance / 1500,
    easing: (time) => (time < 0.5 ? 2 * time * time : 1 - 2 * (1 - time) ** 2),
  })
}

export function stopGlide() {
  active?.stop()
  active?.start()
}

/** Pesan yang lebih panjang dari kotaknya digulir sendiri oleh browser. Kotak yang masih muat tidak menahan halaman. */
const hasOwnScroll = (node: HTMLElement) => node.matches('textarea') && node.scrollHeight > node.clientHeight

/** Lenis dan GSAP memakai satu ticker supaya scroll dan animasi tidak saling mendahului. */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const lenis = new Lenis({ anchors: true, prevent: hasOwnScroll })
    active = lenis
    const tick = (time: number) => lenis.raf(time * 1000)
    lenis.on('scroll', emitSmoothScroll)
    gsap.ticker.add(tick)
    // Sisa guliran roda mouse dihentikan dulu, supaya tidak menarik halaman kembali dari tujuan tombolnya.
    const settle = ({ key }: KeyboardEvent) => {
      if (SCROLL_KEYS.has(key) && lenis.isScrolling) stopGlide()
    }
    window.addEventListener('keydown', settle)
    gsap.ticker.lagSmoothing(0)
    return () => {
      window.removeEventListener('keydown', settle)
      gsap.ticker.remove(tick)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
      active = null
    }
  }, [enabled])
}
