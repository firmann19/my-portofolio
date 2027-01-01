import type { KeyboardEvent } from 'react'
import type { ProjectScreen } from '@/data/portfolio'

const BUTTON =
  'min-h-11 rounded-lg px-2.5 font-medium transition-colors motion-reduce:transition-none xl:px-3.5 aria-[current=true]:bg-raised aria-pressed:bg-raised'

interface ProjectControlsProps {
  screens: ProjectScreen[]
  screenIndex: number
  phone: boolean
  onScreenChange: (index: number) => void
  onPhoneChange: (phone: boolean) => void
  /** Pointer di atas tombol: gambarnya boleh mulai dimuat. */
  onScreenIntent: (index: number) => void
  onPhoneIntent: (phone: boolean) => void
}

/** Langkah antar layar, dan pilihan tampilan desktop atau HP. */
export function ProjectControls({
  screens,
  screenIndex,
  phone,
  onScreenChange,
  onPhoneChange,
  onScreenIntent,
  onPhoneIntent,
}: ProjectControlsProps) {
  const moveWithKeys = (event: KeyboardEvent<HTMLUListElement>) => {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!delta) return
    event.preventDefault()
    const next = (screenIndex + delta + screens.length) % screens.length
    onScreenChange(next)
    event.currentTarget.querySelectorAll('button')[next]?.focus({ preventScroll: true })
  }

  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <ul aria-label="Screens" onKeyDown={moveWithKeys} className="-ml-2.5 flex flex-wrap gap-1 xl:-ml-3.5">
        {screens.map(({ label }, index) => (
          <li key={label}>
            <button
              type="button"
              aria-current={index === screenIndex}
              onClick={() => onScreenChange(index)}
              onPointerEnter={() => onScreenIntent(index)}
              className={`${BUTTON} ${index === screenIndex ? '' : 'text-muted hover:text-fg'}`}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
      {screens.some(({ phoneSrc }) => phoneSrc) && (
        <div role="group" aria-label="Preview size" className="-mx-2.5 flex gap-1 xl:-mr-3.5 xl:ml-0">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={phone === value}
              onClick={() => onPhoneChange(value)}
              onPointerEnter={() => onPhoneIntent(value)}
              className={`${BUTTON} ${phone === value ? '' : 'text-muted hover:text-fg'}`}
            >
              {value ? 'Phone' : 'Desktop'}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
