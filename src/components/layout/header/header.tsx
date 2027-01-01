import type { Theme } from '@/config/theme'
import './header.css'
import { currentMark, hrefOf, SHORTCUTS, type Place } from './places'
import { SiteLogo } from './site-logo'
import { SiteMenu } from './site-menu'
import { HeaderTools } from './tools'

interface HeaderProps {
  place: Place
  theme: Theme
  onToggleTheme: () => void
  reducedMotion: boolean
}

/** Bilah di atas semua halaman. Tingginya 64px; perpindahan antarbagian dan adegan 3D bergantung padanya. */
export function Header({ place, theme, onToggleTheme, reducedMotion }: HeaderProps) {
  // Latar solid: kartu dan objek 3D lewat di bawah header saat halaman digulir.
  return (
    <header className="fixed inset-x-0 top-0 z-20 border-b border-line bg-bg">
      <div className="page-frame flex h-16 items-center gap-2 sm:gap-4">
        <SiteLogo place={place} reducedMotion={reducedMotion} />
        <nav aria-label="Sections" className="hidden lg:mr-3 lg:block">
          <ul className="flex gap-5 xl:gap-8">
            {SHORTCUTS.map(({ place: target, label }) => (
              <li key={target}>
                <a
                  href={hrefOf(target, place)}
                  aria-current={currentMark(target, place)}
                  className="flex min-h-11 min-w-11 items-center justify-center font-medium decoration-transparent decoration-3 underline-offset-8 transition-colors hover:underline hover:decoration-fg aria-[current=location]:underline aria-[current=location]:decoration-accent motion-reduce:transition-none"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <HeaderTools theme={theme} onToggleTheme={onToggleTheme} />
        <SiteMenu place={place} />
      </div>
    </header>
  )
}
