import type { Theme } from '@/config/theme'

const SUN =
  'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2v2M12 20v2M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2 12h2M20 12h2M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5'
const MOON = 'M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z'

interface ThemeToggleProps {
  theme: Theme
  onToggle: () => void
}

/** Ikon dan labelnya menunjukkan tema yang akan diaktifkan, bukan tema saat ini. */
export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === 'dark'
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-card transition-colors hover:border-muted hover:bg-raised motion-reduce:transition-none"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <path d={isDark ? SUN : MOON} />
      </svg>
    </button>
  )
}
