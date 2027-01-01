import { socialIcon } from '@/components/ui/social-icons'
import type { Theme } from '@/config/theme'
import { profile } from '@/data/portfolio'
import { ThemeToggle } from './theme-toggle'

const github = profile.links.find(({ label }) => label === 'GitHub')
const icon = socialIcon('GitHub')

interface HeaderToolsProps {
  theme: Theme
  onToggleTheme: () => void
}

export function HeaderTools({ theme, onToggleTheme }: HeaderToolsProps) {
  return (
    <div className="flex shrink-0 gap-2">
      {github && icon && (
        <a
          href={github.url}
          target="_blank"
          rel="noreferrer"
          aria-label="GitHub (new tab)"
          title="GitHub"
          className="hidden size-11 place-items-center rounded-lg border border-line bg-card transition-colors hover:border-muted hover:bg-raised motion-reduce:transition-none sm:grid"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-5.5 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d={icon} />
          </svg>
        </a>
      )}
      <ThemeToggle theme={theme} onToggle={onToggleTheme} />
    </div>
  )
}
