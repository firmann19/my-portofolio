import { useRef, type KeyboardEvent } from 'react'
import type { Project } from '@/data/portfolio'

/** Cadangan kalau `file` kosong: "Booking app" menjadi "booking.tsx". */
const toFileName = (title: string) => `${title.toLowerCase().match(/[\p{L}\p{N}]+/u)?.[0] ?? 'project'}.tsx`

interface ProjectTabsProps {
  projects: Project[]
  activeIndex: number
  panelId: string
  onSelect: (index: number) => void
  /** Pointer di atas tab: gambar pertamanya boleh mulai dimuat. */
  onIntent: (index: number) => void
}

export function ProjectTabs({ projects, activeIndex, panelId, onSelect, onIntent }: ProjectTabsProps) {
  const list = useRef<HTMLDivElement>(null)

  const select = (index: number) => {
    onSelect(index)
    const tab = list.current?.children[index]
    if (!(tab instanceof HTMLElement)) return
    // Hanya deretan tab yang digeser, bukan halaman.
    tab.focus({ preventScroll: true })
    list.current?.scrollTo({ left: tab.offsetLeft - 24 })
  }

  const moveWithKeys = (event: KeyboardEvent) => {
    const last = projects.length - 1
    const target = {
      ArrowRight: activeIndex === last ? 0 : activeIndex + 1,
      ArrowLeft: activeIndex === 0 ? last : activeIndex - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    select(target)
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label="Projects"
      onKeyDown={moveWithKeys}
      className="relative flex overflow-x-auto bg-raised [scrollbar-width:none]"
    >
      {projects.map(({ id, title, file }, index) => {
        const active = index === activeIndex
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`project-tab-${id}`}
            aria-selected={active}
            aria-controls={panelId}
            tabIndex={active ? 0 : -1}
            onClick={() => select(index)}
            onPointerEnter={() => onIntent(index)}
            className={`flex min-h-14 shrink-0 grow flex-col justify-center border-r border-b border-line px-4 text-left whitespace-nowrap transition-colors last:border-r-0 focus-visible:-outline-offset-3 motion-reduce:transition-none xl:px-5 ${
              active ? 'border-b-transparent bg-card' : 'text-muted hover:text-fg'
            }`}
          >
            <span className="flex items-center gap-2 font-mono text-[13px] text-muted">
              <span aria-hidden="true" className={`size-2 rounded-full ${active ? 'bg-accent' : 'bg-muted/50'}`} />
              {file ?? toFileName(title)}
            </span>
            <span className="font-medium">{title}</span>
          </button>
        )
      })}
    </div>
  )
}
