import type { MouseEvent, PointerEvent } from 'react'
import type { ProcessStep } from '@/data/portfolio'
import { Line, Node } from './contact-line'

interface StepProps {
  step: ProcessStep
  active: boolean
  /** Cahaya dari pesan yang terkirim sudah sampai di sini. */
  reached: boolean
  last: boolean
  onHover: (on: boolean) => void
  onTap: () => void
}

/** Satu tahap kerja di garis yang sama dengan formulirnya. */
export function Step({ step: { title, activity, outcome }, active, reached, last, onHover, onTap }: StepProps) {
  const point = (on: boolean) => (event: PointerEvent) => {
    if (event.pointerType === 'mouse') onHover(on)
  }
  const tap = ({ nativeEvent }: MouseEvent) => {
    if (!(nativeEvent instanceof window.PointerEvent && nativeEvent.pointerType === 'mouse')) onTap()
  }
  return (
    <li data-active={active || undefined} className={`group/step relative pl-8 md:pl-13 ${last ? 'grow' : 'pb-4'}`}>
      {/* Dari tahap terakhir garisnya turun sampai ke footer. */}
      {last ? <Line className="top-8 -bottom-(--section-end)" tail /> : <Line className="top-8 bottom-[-2rem]" />}
      <span aria-hidden="true" className="absolute top-0 left-[7px] h-8 w-0.5 bg-line md:left-[11px]">
        <span
          className={`absolute inset-0 origin-top bg-accent transition-transform duration-500 ease-out motion-reduce:transition-none ${
            reached ? 'delay-500' : 'scale-y-0'
          }`}
        />
      </span>
      <Node lit={reached} late />
      <div data-part="rise">
        <div
          onPointerEnter={point(true)}
          onPointerLeave={point(false)}
          onClick={tap}
          className="pointer-events-auto @container relative rounded-xl px-4 py-4 md:px-6"
        >
          {/* Kartu dan tepinya hanya muncul di tahap yang sedang dibaca. */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-xl border border-line bg-card"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 origin-left scale-x-[0.97] rounded-xl border border-accent bg-card opacity-0 transition duration-300 ease-out group-data-active/step:scale-x-100 group-data-active/step:opacity-100 motion-reduce:transition-none"
          />
          <div className="relative transition-transform duration-300 ease-out group-data-active/step:translate-x-1 @md:grid @md:grid-cols-[8.5rem_1fr] @md:gap-x-4 motion-reduce:transition-none">
            <h3 className="text-xl leading-7 font-bold tracking-tight">{title}</h3>
            <div>
              <p className="mt-1 leading-7 text-pretty @md:mt-0">{activity}</p>
              <p className="text-pretty text-muted">
                <span className="text-accent">You get</span> {outcome}
              </p>
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}
