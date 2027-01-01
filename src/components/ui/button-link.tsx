import type { ReactNode } from 'react'

const VARIANTS = {
  /** Ajakan utama halaman. Hanya untuk "Discuss a project". */
  primary: 'border-accent bg-accent text-on-accent hover:border-fg hover:bg-fg hover:text-bg',
  solid: 'border-fg bg-fg text-bg hover:border-muted hover:bg-muted',
  outline: 'border-muted bg-bg text-fg hover:bg-raised',
}

interface ButtonLinkProps {
  href: string
  variant: keyof typeof VARIANTS
  /** Dibuka di tab baru. */
  external?: boolean
  onClick?: () => void
  /** Ukuran dan posisi, misalnya "min-h-12 px-5". */
  className: string
  children: ReactNode
}

export function ButtonLink({ href, variant, external, onClick, className, children }: ButtonLinkProps) {
  return (
    <a
      href={href}
      onClick={onClick}
      {...(external && { target: '_blank', rel: 'noreferrer' })}
      className={`items-center justify-center rounded-lg border font-medium transition-colors motion-reduce:transition-none ${VARIANTS[variant]} ${className}`}
    >
      {children}
      {external && <span className="sr-only"> (new tab)</span>}
    </a>
  )
}
