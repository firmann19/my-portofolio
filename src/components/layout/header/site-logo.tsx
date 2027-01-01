import { profile } from '@/data/portfolio'
import { HelmetMark } from './helmet-mark'
import { hrefOf, type Place } from './places'

const ROOT = profile.name.split(/\s+/)[0].toLowerCase()

interface SiteLogoProps {
  place: Place
  reducedMotion: boolean
}

/**
 * Helm dan nama. Begitu pengunjung masuk ke sebuah bagian atau halaman lain, namanya berganti menjadi jalur seperti
 * firman/projects, jadi logonya sekaligus memberi tahu letaknya. Pembaca layar selalu mendapat nama yang sama.
 */
export function SiteLogo({ place, reducedMotion }: SiteLogoProps) {
  const top = place === 'hero'
  const swap = 'col-start-1 row-start-1 self-center whitespace-nowrap transition duration-300 ease-out motion-reduce:transition-none'

  return (
    <a
      href={hrefOf('hero', place)}
      aria-label={`${profile.name}, home`}
      className="site-logo mr-auto flex min-h-11 min-w-0 items-center gap-2 rounded-lg sm:gap-2.5"
    >
      <HelmetMark alive={!reducedMotion} className="size-8 shrink-0 sm:size-9" />
      {/* Keduanya menempati sel yang sama, jadi lebarnya tetap saat berganti. */}
      <span aria-hidden="true" className="grid min-w-0">
        <span className={`${swap} text-[1.0625rem] font-bold tracking-tight sm:text-lg ${top ? '' : '-translate-y-2.5 opacity-0'}`}>
          {profile.name}
        </span>
        <span className={`${swap} font-mono text-[0.8125rem] font-medium sm:text-sm ${top ? 'translate-y-2.5 opacity-0' : ''}`}>
          <span className="text-muted">{ROOT}/</span>
          {/* key baru memutar ulang gerak masuknya di setiap perpindahan. */}
          <span key={place} className="site-logo-place inline-block">
            {!top && place}
            <span className="site-logo-cursor" />
          </span>
        </span>
      </span>
    </a>
  )
}
