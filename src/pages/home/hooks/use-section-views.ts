import { useEffect, useState } from 'react'
import { SECTION_IDS, type SectionId } from '@/data/portfolio'
import { onSmoothScroll } from '@/utils/scroll-frame'
import { watchLayout } from '@/utils/watch-layout'
import { settleScroll, type Passage } from './settle-scroll'

/** Tinggi header. Awal setiap section berhenti tepat di bawahnya. */
const HEADER = 64

/*
 * Satu perpindahan berjalan dari tampilan terakhir section lama (0) sampai awal section baru (1). Isi yang lama habis
 * dulu, baru yang baru muncul, jadi isi dua section tidak pernah terbaca bersamaan.
 */
const LEAVE = [0.06, 0.38] as const
const ENTER = [0.4, 0.68] as const
/** Teks pembuka bertahan sedikit lebih lama, supaya panel 3D di sampingnya tidak tertinggal sendirian. */
const HERO_LEAVE = [0.16, 0.48] as const
const HERO_ENTER = [0.48, 0.72] as const
/**
 * Di HP kartunya lewat di depan Arka. Isinya habis dulu sementara dasar kartunya tetap rapat, baru kartunya hilang,
 * jadi tulisan tidak pernah bertumpuk dengan Arka. Berlaku untuk section yang punya [data-solid].
 */
const TEXT_LEAVE = [0.06, 0.28] as const
const CARD_LEAVE = [0.28, 0.38] as const
const PHONE = '(width < 48rem)'
/** Di titik ini section baru menjadi aktif: teks lamanya baru habis, dan adegan 3D mulai berganti. */
const SWITCH = 0.38

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const share = (value: number, [from, to]: readonly [number, number]) => clamp((value - from) / (to - from))

/**
 * Menjaga supaya satu layar hanya menampilkan satu section: memudarkan yang lama dan memunculkan yang baru menurut
 * posisi gulir, lalu merapikan posisi halaman kalau pengunjung berhenti di antara keduanya.
 * Tanpa `animated` (reduced motion) isinya berganti seketika dan posisi halaman tidak pernah digeser.
 * Mengembalikan section yang sedang dibaca.
 */
export function useSectionViews(animated: boolean): SectionId {
  const [active, setActive] = useState<SectionId>('hero')

  useEffect(() => {
    const sections = SECTION_IDS.flatMap((id) => document.getElementById(id) ?? [])
    if (sections.length === 0) return
    let passages: Passage[] = []
    let faded: HTMLElement[] = []
    let phone = false
    /** Masukan terakhir dari keyboard, bukan dari mouse atau sentuhan. */
    let keyboard = false

    const measure = () => {
      const scroll = window.scrollY
      phone = window.matchMedia(PHONE).matches
      passages = sections.slice(1).map((section) => {
        const top = section.getBoundingClientRect().top + scroll
        return { from: top - window.innerHeight, to: top - HEADER }
      })
    }

    const progressOf = ({ from, to }: Passage) => (window.scrollY - from) / (to - from)

    /** Section dengan elemen yang sedang difokus dan tampak di layar. */
    const focusedSection = () => {
      const element = document.activeElement
      if (!element?.matches(':focus-visible')) return
      const { top, bottom } = element.getBoundingClientRect()
      return bottom > HEADER && top < window.innerHeight ? sections.find((section) => section.contains(element)) : undefined
    }

    const draw = () => {
      const current = passages.findLastIndex((passage) => progressOf(passage) >= SWITCH) + 1
      setActive(SECTION_IDS[current])

      const moving = passages.findIndex((passage) => {
        const progress = progressOf(passage)
        return progress > 0 && progress < 1
      })
      const pair = moving < 0 ? [] : [sections[moving], sections[moving + 1]]
      for (const section of faded) if (!pair.includes(section)) clear(section)
      faded = pair
      if (moving < 0) return

      const progress = progressOf(passages[moving])
      // Yang difokus dengan keyboard harus selalu terlihat, juga di tengah perpindahan.
      const focused = keyboard ? focusedSection() : undefined
      const held = focused && pair.includes(focused) ? focused : undefined
      // Tanpa animasi keduanya berganti seketika, supaya di posisi mana pun selalu ada isi yang terbaca.
      const solid = animated && phone && pair[0].querySelector('[data-solid]') !== null
      const [leave, enter] = moving === 0 ? [HERO_LEAVE, HERO_ENTER] : [solid ? CARD_LEAVE : LEAVE, ENTER]
      const opacities = animated
        ? [1 - share(progress, leave), share(progress, enter)]
        : [Number(progress < SWITCH), Number(progress >= SWITCH)]
      const texts = [solid ? 1 - share(progress, TEXT_LEAVE) : 1, 1]
      pair.forEach((section, index) => {
        const opacity = held ? Number(section === held) : opacities[index]
        const text = held ? 1 : texts[index]
        section.style.opacity = opacity === 1 ? '' : opacity.toFixed(3)
        if (text === 1) section.style.removeProperty('--text-shown')
        else section.style.setProperty('--text-shown', text.toFixed(3))
        // Tombol yang tidak terlihat juga tidak boleh menangkap klik.
        section.toggleAttribute('data-away', Math.min(opacity, text) < 0.2)
      })
    }

    const onKeyboard = () => {
      keyboard = true
    }
    const onPointer = () => {
      keyboard = false
    }

    const refresh = () => {
      measure()
      draw()
    }

    const stopWatching = watchLayout(sections[0], refresh)
    const stopSmooth = onSmoothScroll(draw)
    window.addEventListener('scroll', draw, { passive: true })
    document.addEventListener('focusin', draw)
    document.addEventListener('focusout', draw)
    window.addEventListener('keydown', onKeyboard, { capture: true })
    window.addEventListener('wheel', onPointer, { capture: true, passive: true })
    window.addEventListener('pointerdown', onPointer, { capture: true })
    refresh()

    const stopSettling = animated ? settleScroll(() => passages, () => focusedSection() !== undefined) : undefined

    return () => {
      stopSettling?.()
      stopWatching()
      stopSmooth()
      window.removeEventListener('scroll', draw)
      document.removeEventListener('focusin', draw)
      document.removeEventListener('focusout', draw)
      window.removeEventListener('keydown', onKeyboard, { capture: true })
      window.removeEventListener('wheel', onPointer, { capture: true })
      window.removeEventListener('pointerdown', onPointer, { capture: true })
      faded.forEach(clear)
    }
  }, [animated])

  return active
}

function clear(section: HTMLElement) {
  section.style.opacity = ''
  section.style.removeProperty('--text-shown')
  section.removeAttribute('data-away')
}
