import { useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react'
import { useMediaQuery } from '@/hooks/use-media-query'
import { currentMark, hrefOf, isHome, SHORTCUTS, type PlaceLink, type Place } from './places'

/** Tautan yang hanya ada di menu. Di layar sempit, SHORTCUTS ikut tampil di atasnya. */
const LINKS: PlaceLink[] = [
  { place: 'blogs', label: 'Blogs' },
  { place: 'support', label: 'Support' },
  { place: 'contact', label: 'Contact' },
]

/** Sejauh ini halaman digulir, dalam px, barulah menunya menutup. Sisa gerak gulir sebelumnya tidak ikut menutupnya. */
const SCROLLED_AWAY = 48

/**
 * Tombol Menu dan kartu kecil berisi tautan di bawahnya. Halamannya tetap terlihat dan bisa dipakai, jadi ini bukan
 * dialog: kartunya menutup lewat Esc, klik di luar, menggulir halaman, atau saat fokus keluar darinya.
 */
export function SiteMenu({ place }: { place: Place }) {
  const [open, setOpen] = useState(false)
  const [pointed, setPointed] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  // Sama dengan lg di Tailwind: mulai lebar ini SHORTCUTS sudah terlihat di header.
  const wide = useMediaQuery('(min-width: 64rem)')
  const links = wide ? LINKS : [...SHORTCUTS, ...LINKS]
  const active = pointed ?? links.findIndex((link) => link.place === place)

  useEffect(() => {
    if (!open) return
    const start = window.scrollY

    const close = () => {
      // Fokus tidak boleh tertinggal di tautan yang sudah tersembunyi.
      if (root.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true })
      setOpen(false)
    }
    const onPointerDown = ({ target }: PointerEvent) => {
      if (!root.current?.contains(target as Node)) setOpen(false)
    }
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === 'Escape') close()
    }
    const onScroll = () => {
      if (Math.abs(window.scrollY - start) > SCROLLED_AWAY) close()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onScroll)
    }
  }, [open])

  const toggle = () => {
    setPointed(null)
    setOpen(!open)
  }

  const leave = ({ relatedTarget }: FocusEvent) => {
    setPointed(null)
    if (relatedTarget && !root.current?.contains(relatedTarget)) setOpen(false)
  }

  /** Di halaman yang sama, Tab berikutnya mulai dari bagian yang dituju, bukan dari header. */
  const follow = ({ currentTarget, ctrlKey, metaKey, shiftKey }: MouseEvent<HTMLAnchorElement>) => {
    if (ctrlKey || metaKey || shiftKey) return
    setOpen(false)
    const section = isHome(place) && currentTarget.hash ? document.getElementById(currentTarget.hash.slice(1)) : null
    if (!section) return
    section.tabIndex = -1
    section.focus({ preventScroll: true })
    section.blur()
    section.removeAttribute('tabindex')
  }

  return (
    <div ref={root} onBlur={leave} className="flex shrink-0">
      {/* Dua garis tipisnya menjadi tanda silang saat menunya terbuka. */}
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="site-menu"
        className="-mr-2 inline-flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-lg px-2 font-medium"
      >
        <span className="max-[23.4rem]:hidden">Menu</span>
        <span aria-hidden="true" className="menu-lines relative block h-3 w-5.5">
          <span className="menu-line menu-line-top" />
          <span className="menu-line menu-line-bottom" />
        </span>
      </button>

      <nav id="site-menu" aria-label="Main" data-open={open || undefined} className="site-menu">
        <ul className="relative" onPointerLeave={() => setPointed(null)}>
          {links.map(({ place: target, label }, index) => (
            <li key={target}>
              <a
                href={hrefOf(target, place)}
                aria-current={currentMark(target, place)}
                onClick={follow}
                onPointerEnter={({ pointerType }) => pointerType === 'mouse' && setPointed(index)}
                onFocus={({ target: link }) => link.matches(':focus-visible') && setPointed(index)}
                className="site-menu-link"
              >
                {label}
              </a>
            </li>
          ))}
          {/* Satu titik tembaga: letak pengunjung, lalu tautan yang ditunjuk. */}
          {active >= 0 && (
            <li aria-hidden="true" className="site-menu-marker" style={{ transform: `translateY(${active * 100}%)` }}>
              <span className="bg-accent" />
            </li>
          )}
        </ul>
      </nav>
    </div>
  )
}
