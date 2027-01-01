import { socialIcon } from './social-icons'

interface SocialLinkProps {
  label: string
  url: string
  /** Warna ikonnya, termasuk saat disorot. */
  iconClassName?: string
}

export function SocialLink({ label, url, iconClassName = 'text-muted hover:text-fg' }: SocialLinkProps) {
  const icon = socialIcon(label)
  const newTab = url.startsWith('http')

  return (
    <a
      href={url}
      {...(newTab && { target: '_blank', rel: 'noreferrer' })}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg transition-colors motion-reduce:transition-none ${
        icon ? iconClassName : 'px-2 font-medium underline decoration-muted decoration-2 underline-offset-4 hover:decoration-fg'
      }`}
    >
      {icon && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-6 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]"
        >
          <path d={icon} />
        </svg>
      )}
      <span className={icon && 'sr-only'}>{label}</span>
      {newTab && <span className="sr-only"> (new tab)</span>}
    </a>
  )
}
