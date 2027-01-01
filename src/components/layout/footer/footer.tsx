import { useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { socialIcon } from '@/components/ui/social-icons'
import { SocialLink } from '@/components/ui/social-link'
import { profile } from '@/data/portfolio'
import { trackFooter } from './footer-motion'
import { getWhatsappUrl } from './whatsapp-url'

const PAGES = [
  { label: 'Blogs', url: '/blogs/' },
  { label: 'Support', url: '/support/' },
]

const whatsappUrl = getWhatsappUrl()
const SOCIALS = [
  ...profile.links,
  ...(whatsappUrl ? [{ label: 'WhatsApp', url: whatsappUrl }] : []),
  { label: 'Email', url: `mailto:${profile.email}` },
]

/** Ikon yang sedang ditunjuk. Letaknya disimpan terus supaya sorotannya memudar di tempat. */
interface Spot {
  label: string
  left: number
  width: number
  shown: boolean
  /** Sorotannya sudah terlihat, jadi ia meluncur dari ikon sebelumnya. */
  glides: boolean
}

const NO_SPOT: Spot = { label: '', left: 0, width: 0, shown: false, glides: false }

interface FooterProps {
  reducedMotion: boolean
  /** Alamat halaman yang sedang dibuka, untuk menandai tautannya. */
  current?: string
}

/** Penutup semua halaman. Garis komit dari Experience dan formulir berakhir di tepi atasnya. */
export function Footer({ reducedMotion, current }: FooterProps) {
  const footer = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (footer.current) return trackFooter(footer.current, !reducedMotion)
  }, [reducedMotion])

  return (
    <footer ref={footer} className="group/footer relative z-10 bg-bg text-[0.9375rem]">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 -translate-y-1/2 overflow-hidden bg-line">
        <span data-part="line" className="absolute inset-0 origin-[calc(var(--page-edge)+var(--track-x))_50%] bg-accent" />
      </span>
      {/* Titik terakhir, tepat di bawah garis di Contact. */}
      <span
        aria-hidden="true"
        className="absolute top-0 left-[calc(var(--page-edge)+var(--track-x))] size-4 -translate-1/2 rounded-full border-2 border-muted bg-bg md:size-5"
      >
        <span className="absolute -inset-0.5 scale-0 rounded-full bg-accent transition-transform duration-300 ease-out group-data-lit/footer:scale-100 motion-reduce:transition-none" />
      </span>

      <div className="page-frame grid justify-items-center gap-y-2 pt-8 pb-7 md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-x-4 md:py-7">
        <div className="text-center max-md:order-last max-md:mt-2 md:justify-self-start md:text-left">
          <p className="font-medium">
            © {new Date().getFullYear()} {profile.name}
          </p>
          {/* Selalu tertulis, supaya bisa disalin tanpa aplikasi email. */}
          <p className="text-sm text-muted select-all">{profile.email}</p>
        </div>
        <Socials />
        <ul className="flex justify-center gap-x-7 md:justify-self-end">
          {PAGES.map(({ label, url }) => (
            <li key={url}>
              <PageLink label={label} url={url} current={url === current} />
            </li>
          ))}
        </ul>
      </div>
    </footer>
  )
}

/** Ikon tautan dengan satu sorotan bersama. Namanya muncul di bawah ikon yang ditunjuk. */
function Socials() {
  const [spot, setSpot] = useState(NO_SPOT)

  const point = (item: HTMLElement, label: string) => {
    // Label tanpa ikon tampil sebagai teks bergaris bawah, jadi tidak perlu disorot.
    if (!socialIcon(label)) return hide()
    setSpot(({ shown }) => ({ label, left: item.offsetLeft, width: item.offsetWidth, shown: true, glides: shown }))
  }
  const hide = () => setSpot((last) => ({ ...last, shown: false }))

  const leave = ({ currentTarget }: PointerEvent<HTMLElement>) => {
    // Kembali ke ikon yang masih difokus dengan keyboard, kalau ada.
    const focused = currentTarget.querySelector(':focus-visible')?.closest('li')
    if (focused) point(focused, SOCIALS[[...currentTarget.children].indexOf(focused)].label)
    else hide()
  }
  const blur = ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
    if (!currentTarget.contains(relatedTarget)) hide()
  }

  const motion = `duration-300 ease-[cubic-bezier(0.3,1.2,0.4,1)] motion-reduce:transition-none ${
    spot.glides ? 'transition-[transform,opacity]' : 'transition-opacity'
  } ${spot.shown ? '' : 'opacity-0'}`

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className={`absolute top-0 left-0 size-11 rounded-lg bg-accent ${motion}`}
        style={{ transform: `translate3d(${spot.left}px, 0, 0)` }}
      />
      <ul onPointerLeave={leave} onBlur={blur} className="relative flex gap-x-1">
        {SOCIALS.map(({ label, url }) => (
          <li
            key={label}
            data-active={(spot.shown && spot.label === label) || undefined}
            onPointerEnter={({ currentTarget, pointerType }) => pointerType === 'mouse' && point(currentTarget, label)}
            onFocus={({ currentTarget, target }) => target.matches(':focus-visible') && point(currentTarget, label)}
          >
            <SocialLink label={label} url={url} iconClassName="text-fg in-data-active:text-on-accent" />
          </li>
        ))}
      </ul>
      <span
        aria-hidden="true"
        className={`absolute top-full left-0 w-max pt-0.5 text-xs leading-5 font-medium ${motion}`}
        style={{ transform: `translate3d(calc(${spot.left + spot.width / 2}px - 50%), 0, 0)` }}
      >
        {spot.label}
      </span>
    </div>
  )
}

/** Saat disorot, sepotong garis komit tergambar di bawahnya dan berakhir di sebuah titik. */
function PageLink({ label, url, current }: { label: string; url: string; current: boolean }) {
  return (
    <a
      href={url}
      aria-current={current ? 'page' : undefined}
      className="group/link relative inline-flex min-h-11 items-center rounded-lg font-medium text-muted transition-colors duration-200 hover:text-fg focus-visible:text-fg aria-[current=page]:text-fg motion-reduce:transition-none"
    >
      {label}
      <span
        aria-hidden="true"
        className="absolute bottom-2 left-0 h-0.5 w-full origin-left scale-x-0 bg-accent transition-transform duration-300 ease-out group-hover/link:scale-x-100 group-focus-visible/link:scale-x-100 group-aria-[current=page]/link:scale-x-100 motion-reduce:transition-none"
      />
      <span
        aria-hidden="true"
        className="absolute -right-1 bottom-1.5 size-1.5 scale-0 rounded-full bg-accent transition-transform duration-200 ease-out group-hover/link:scale-100 group-hover/link:delay-200 group-focus-visible/link:scale-100 group-focus-visible/link:delay-200 group-aria-[current=page]/link:scale-100 motion-reduce:transition-none"
      />
    </a>
  )
}
