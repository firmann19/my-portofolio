import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SectionHeading } from '@/components/ui/section-heading'
import { processSteps } from '@/data/portfolio'
import { usePointerLeads } from '@/pages/home/hooks/use-pointer-leads'
import { CONTACT_IDLE, type ContactCue } from '@/stores/contact-cue'
import { ContactForm, type FormStatus } from './contact-form'
import { Line, Marker, Node } from './contact-line'
import { trackContact } from './contact-motion'
import { Step } from './process-step'

interface ContactProps {
  reducedMotion: boolean
  /** Dipakai adegan 3D. Hanya dipanggil saat isinya berubah, bukan di setiap ketikan. */
  onCueChange: (cue: ContactCue) => void
}

/** Pesan pengunjung adalah titik pertama di garisnya, dan tahap kerja menyusul di garis yang sama. */
export function Contact({ reducedMotion, onCueChange }: ContactProps) {
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const [scrolled, setScrolled] = useState(0)
  /** Tahap di bawah mouse. Baru berlaku setelah mouse digerakkan. */
  const [hovered, setHovered] = useState<number | null>(null)
  const [pointerLeads, restPointer] = usePointerLeads()
  /** Yang diketuk atau difokus; didahulukan sampai gulirannya pindah ke tahap lain. */
  const [picked, setPicked] = useState<number | null>(null)
  const [status, setStatus] = useState<FormStatus>(CONTACT_IDLE)
  const { filled, field, phase } = status
  const step = (pointerLeads ? hovered : null) ?? picked ?? scrolled
  const sent = phase === 'sent'
  /** Setelah terkirim, penandanya menunggu di tahap pertama. */
  const marked = sent && step === 0 ? 1 : step

  const changeStep = useCallback((next: number) => {
    setScrolled(next)
    setPicked(null)
  }, [])

  const changeStatus = useCallback((next: FormStatus) => {
    setStatus(next)
    if (!next.field) return
    setPicked(0)
    restPointer()
  }, [restPointer])

  useLayoutEffect(() => {
    if (section.current) return trackContact(section.current, !reducedMotion, changeStep)
  }, [reducedMotion, changeStep])

  useEffect(() => {
    onCueChange({ step, filled, field, phase })
  }, [step, filled, field, phase, onCueChange])

  // Penanda di garis berjalan ke isian yang sedang difokus, atau ke titik tahap yang sedang dibaca.
  useLayoutEffect(() => {
    const list = track.current
    if (!list) return
    const place = () => {
      const control = field && marked === 0 ? list.querySelector<HTMLElement>(`[name="${field}"]`) : null
      const target =
        control?.closest('fieldset') ?? control ?? list.querySelectorAll<HTMLElement>('[data-part="node"]')[marked]
      if (!target || !marker.current) return
      // offsetTop tidak terpengaruh gerak masuk kartunya.
      let top = target.offsetHeight / 2
      for (let element: Element | null = target; element instanceof HTMLElement && element !== list; element = element.offsetParent) {
        top += element.offsetTop
      }
      marker.current.style.transform = `translate3d(0, ${top}px, 0)`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(list)
    return () => observer.disconnect()
  }, [field, marked])

  return (
    <section ref={section} id="contact" aria-labelledby="contact-title" className="page-frame section-view flex flex-col">
      {/* Sisi kanan dikosongkan untuk objek 3D. */}
      <div className="relative flex grow flex-col md:w-[56%]">
        {/* Di HP judulnya ikut tergulir: tempatnya dibutuhkan isian saat papan ketik terbuka. */}
        <div className="pointer-events-none relative z-10 [@media(min-width:48rem)_and_(min-height:37.5rem)]:sticky [@media(min-width:48rem)_and_(min-height:37.5rem)]:top-16">
          <div
            data-part="cover"
            aria-hidden="true"
            className="heading-cover absolute -inset-x-12 top-0 -bottom-6 hidden opacity-0 [@media(min-width:48rem)_and_(min-height:37.5rem)]:block"
          />
          <div className="relative max-w-[62%] md:max-w-none">
            <SectionHeading id="contact-title" title="Discuss a project" />
          </div>
        </div>

        <p className="-mx-2 max-w-[56%] rounded-lg bg-bg px-2 pb-2 text-pretty text-muted md:max-w-none md:bg-transparent md:pb-4">
          Tell me what you need. The steps below show how the work goes from there.
        </p>

        <ol ref={track} className="relative flex grow flex-col max-md:mt-6">
          <li className="relative pb-10 pl-8 md:pb-12 md:pl-13">
            <Line className="top-8 bottom-0" share={filled} />
            <Node lit={filled === 1 || sent} done={sent} />
            <div data-part="rise">
              <ContactForm onStatusChange={changeStatus} />
            </div>
          </li>
          {processSteps.map((processStep, index) => (
            <Step
              key={processStep.id}
              step={processStep}
              active={marked === index + 1}
              reached={sent && index === 0}
              last={index === processSteps.length - 1}
              onHover={(on) => setHovered(on ? index + 1 : null)}
              onTap={() => setPicked(index + 1)}
            />
          ))}
          <Marker ref={marker} compact={marked === 0 && field !== null} sending={phase === 'sending'} far={sent} />
        </ol>
      </div>
    </section>
  )
}
