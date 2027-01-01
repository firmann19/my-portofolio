import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { SectionHeading } from '@/components/ui/section-heading'
import { education, experiences } from '@/data/portfolio'
import { trackExperience } from './experience-motion'

interface ExperienceProps {
  reducedMotion: boolean
  /** Pekerjaan yang sedang di titik baca; dipakai juga oleh karakter 3D. */
  onExperienceChange: (index: number) => void
}

export function Experience({ reducedMotion, onExperienceChange }: ExperienceProps) {
  const section = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (section.current) return trackExperience(section.current, !reducedMotion, onExperienceChange)
  }, [reducedMotion, onExperienceChange])

  return (
    <section
      ref={section}
      id="experience"
      aria-labelledby="experience-title"
      className="group/section page-frame section-view"
    >
      {/* Sisi kanan dikosongkan untuk objek 3D. */}
      <div className="relative md:w-[55%]">
        <div data-part="heading" className="pointer-events-none z-10 group-data-animated/section:sticky group-data-animated/section:top-16">
          {/* Kartu yang naik menghilang di balik penutup ini sebelum mencapai judul. */}
          <div data-part="cover" aria-hidden="true" className="heading-cover absolute -inset-x-5 top-0 -bottom-6 opacity-0 md:-inset-x-12" />
          {/* Garisnya selalu terlihat keluar dari bawah judul. */}
          <div
            aria-hidden="true"
            className="absolute top-0 -bottom-4 -left-1 hidden w-8 bg-linear-to-t from-transparent to-bg to-[1rem] group-data-animated/section:block"
          />
          <div data-fade className="relative">
            <SectionHeading id="experience-title" title="Experience" />
          </div>
        </div>

        <ol>
          {experiences.map(({ id, role, company, location, period, summary, stack }, index) => {
            const current = /present$/i.test(period)
            return (
              <li key={id} data-row className={`relative pb-(--row-space) pl-8 md:pl-13 ${index === 0 ? 'pt-(--heading-space)' : ''}`}>
                <Line className="bottom-0" />
                <div data-part="slot" className="group relative">
                  <Node current={current} />
                  <article data-part="card" data-solid className="relative rounded-2xl border border-line bg-card p-5 md:p-6 xl:p-8">
                    <p className="font-mono text-sm text-accent">{period}</p>
                    <h3 className="mt-2 text-2xl leading-tight font-bold tracking-tight text-balance xl:text-[1.75rem]">{role}</h3>
                    <p className="mt-1.5 flex flex-wrap gap-x-3">
                      <span className="font-medium">{company}</span>
                      {location && <span className="text-muted">{location}</span>}
                    </p>
                    <p className="mt-4 max-w-[60ch] text-pretty text-muted">{summary}</p>
                    <ul aria-label="Technologies" className="mt-5 flex flex-wrap gap-2">
                      {stack.map((name) => (
                        <li key={name} className="rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-sm">
                          {name}
                        </li>
                      ))}
                    </ul>
                    <Overlay part="veil" className="bg-[color-mix(in_srgb,var(--bg)_var(--step-back),transparent)]" />
                    <Overlay part="edge" className="border border-accent" />
                  </article>
                </div>
              </li>
            )
          })}
        </ol>

        {/* Titik pertama dari garisnya: pendidikan. */}
        <div data-row className="relative pl-8 md:pl-13">
          <Line className="h-4" />
          <div data-part="slot" className="group relative">
            <Node small />
            <p data-part="card" data-solid className="relative -ml-2 w-fit rounded-lg bg-bg px-2 py-1 text-pretty">
              <span className="font-medium">{education.degree}</span>
              <span className="flex flex-wrap gap-x-3 text-muted">
                <span>{education.school}</span>
                <span>{education.period}</span>
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Satu ruas garis karier. Tembaganya dipanjangkan experience-motion.ts; tanpa itu, garisnya utuh. */
function Line({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`absolute top-0 left-[7px] w-0.5 bg-line md:left-[11px] ${className}`}>
      <span data-part="line" className="absolute inset-0 origin-top bg-accent" />
    </span>
  )
}

const UNLIT = 'group-data-animated/section:not-group-data-lit:scale-0'

/** Titik commit di garis, dengan penghubung pendek ke kartunya. Pekerjaan sekarang memakai cincin luar. */
function Node({ current = false, small = false }: { current?: boolean; small?: boolean }): ReactNode {
  return (
    <>
      {!small && (
        <span
          aria-hidden="true"
          className={`absolute top-[2.0625rem] -left-3 h-0.5 w-3 origin-left bg-accent transition-transform duration-300 md:top-[2.3125rem] md:-left-7 md:w-7 group-data-animated/section:not-group-data-lit:scale-x-0`}
        />
      )}
      <span
        data-part="node"
        aria-hidden="true"
        className={`absolute -left-8 grid size-4 place-items-center rounded-full border-2 border-muted bg-bg md:-left-12.5 md:size-5 ${
          small ? 'top-2' : 'top-[1.625rem] md:top-7'
        }`}
      >
        {current && (
          <span className={`absolute -inset-1.5 rounded-full border-2 border-accent transition-transform duration-500 ${UNLIT}`} />
        )}
        <span className={`absolute -inset-0.5 rounded-full border-2 border-accent transition-transform duration-300 ${current ? 'bg-accent' : 'bg-bg'} ${UNLIT}`} />
      </span>
    </>
  )
}

function Overlay({ part, className }: { part: string; className: string }) {
  return (
    <span
      data-part={part}
      aria-hidden="true"
      className={`pointer-events-none absolute -inset-px rounded-2xl opacity-0 ${className}`}
    />
  )
}
