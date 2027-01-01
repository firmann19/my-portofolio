import { glideTo, remainingScroll, stopGlide } from './use-smooth-scroll'

/** Lama diam, dalam ms, sampai halaman dianggap berhenti digulir. */
const REST_TIME = 500
/** Gerak sekecil ini, dalam px, belum dianggap niat untuk pindah section. */
const INTENT = 30

export interface Passage {
  /** Posisi gulir di tampilan terakhir section lama dan di awal section baru. */
  from: number
  to: number
}

/**
 * Setelah roda mouse atau trackpad berhenti di antara dua section, halaman meluncur ke salah satunya. Di dalam section
 * tidak pernah. Layar sentuh, scrollbar, dan keyboard tidak disentuh sama sekali.
 */
export function settleScroll(getPassages: () => Passage[], isFocused: () => boolean) {
  let timer = 0
  /** Posisi saat guliran ini dimulai. */
  let origin = window.scrollY
  let pressed = false
  let gliding = false

  const rest = () => {
    timer = 0
    if (pressed || isFocused() || window.getSelection()?.isCollapsed === false) return
    if (remainingScroll() > 3) {
      timer = window.setTimeout(rest, 100)
      return
    }
    const scroll = window.scrollY
    const passage = getPassages().find(({ from, to }) => scroll > from + 2 && scroll < to - 2)
    if (!passage) return
    const { from, to } = passage
    const nearer = scroll - from < to - scroll ? from : to
    // Yang datang dari tengah section berhenti dulu di ujungnya. Yang berangkat dari ujung memang ingin pindah.
    const inside = origin < from - INTENT || origin > to + INTENT
    const moved = scroll - origin
    gliding = true
    glideTo(inside || Math.abs(moved) < INTENT ? nearer : moved > 0 ? to : from)
  }

  const wait = (event: WheelEvent) => {
    if (event.ctrlKey) return
    if (!timer) origin = window.scrollY
    gliding = false
    // Lepasnya tombol mouse di scrollbar tidak pernah dilaporkan browser.
    pressed = event.buttons > 0
    window.clearTimeout(timer)
    timer = window.setTimeout(rest, REST_TIME)
  }

  const interrupt = () => {
    window.clearTimeout(timer)
    timer = 0
    if (gliding) stopGlide()
    gliding = false
  }
  const press = () => {
    pressed = true
    interrupt()
  }
  const release = () => {
    pressed = false
  }

  window.addEventListener('wheel', wait, { passive: true, capture: true })
  window.addEventListener('pointerdown', press)
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  window.addEventListener('keydown', interrupt)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener('wheel', wait, { capture: true })
    window.removeEventListener('pointerdown', press)
    window.removeEventListener('pointerup', release)
    window.removeEventListener('pointercancel', release)
    window.removeEventListener('keydown', interrupt)
  }
}
