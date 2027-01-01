import { useEffect, useRef, type ReactNode } from 'react'
import { processSteps } from '@/data/portfolio'
import type { Inquiry } from './contact-send'

interface ContactSentProps {
  values: Inquiry
  onWriteAnother: () => void
}

/** Menggantikan isi formulir di tempat yang sama, jadi tinggi kartunya tidak berubah. */
export function ContactSent({ values, onWriteAnother }: ContactSentProps) {
  const title = useRef<HTMLHeadingElement>(null)
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    if (!content.current) return
    // Dari tombol di dasar kartu yang tinggi, awal kalimatnya bisa masih di balik judul yang menempel.
    const hidden = parseFloat(getComputedStyle(content.current).top) - content.current.getBoundingClientRect().top
    if (hidden <= 1) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollBy({ top: -hidden, behavior: still ? 'instant' : 'smooth' })
  }, [])

  const next = processSteps[0]
  const details = [
    ['From', `${values.name.trim()}, ${values.email.trim()}`],
    ['Type', values.type],
    ['Deadline', values.deadline.trim()],
    ['Budget', values.budget.trim()],
  ].filter(([, value]) => value)

  return (
    <div className="absolute inset-0 flex flex-col justify-center p-5 md:p-6">
      {/* Menempel: di HP kartunya lebih tinggi dari layar, dan pengunjung sedang ada di ujung bawahnya. */}
      <div ref={content} className="sticky top-24 bottom-8 md:top-64 lg:top-46">
        <Part order={0}>
          <h3 ref={title} tabIndex={-1} className="text-3xl leading-tight font-bold tracking-tight outline-none md:text-4xl">
            Message sent
          </h3>
        </Part>
        <Part order={1}>
          <p className="mt-2 max-w-[46ch] text-lg text-pretty text-muted">
            Thank you. I will read it and reply to <span className="wrap-anywhere text-fg">{values.email.trim()}</span>.
          </p>
        </Part>
        <Part order={2}>
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl border border-line bg-bg p-4">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="font-mono text-sm leading-6 text-accent">{label}</dt>
                <dd className="line-clamp-2 min-w-0 wrap-anywhere">{value}</dd>
              </div>
            ))}
            <div className="col-span-2 mt-1.5 border-t border-line pt-3">
              <dt className="sr-only">Message</dt>
              <dd className="line-clamp-4 wrap-anywhere whitespace-pre-line text-muted">{values.message.trim()}</dd>
            </div>
          </dl>
        </Part>
        <Part order={3}>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            {next && (
              <p>
                <span className="text-muted">Next step:</span> {next.title}
              </p>
            )}
            <button
              type="button"
              onClick={onWriteAnother}
              className="-mx-2 inline-flex min-h-11 items-center rounded-lg px-2 font-medium underline decoration-accent decoration-2 underline-offset-4 hover:decoration-4"
            >
              Write another message
            </button>
          </div>
        </Part>
      </div>
    </div>
  )
}

/** Muncul berurutan, sedikit setelah formulirnya memudar. */
function Part({ order, children }: { order: number; children: ReactNode }) {
  return (
    <div className="animate-settle motion-reduce:animate-none" style={{ animationDelay: `${220 + order * 90}ms` }}>
      {children}
    </div>
  )
}
