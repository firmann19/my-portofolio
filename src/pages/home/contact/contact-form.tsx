import { useEffect, useRef, useState, type ChangeEvent, type FocusEvent, type FormEvent, type PointerEvent } from 'react'
import { Choices, TextArea, TextField } from '@/components/ui/form-field'
import { SendButton } from '@/components/ui/send-button'
import { inquiry, profile } from '@/data/portfolio'
import { canSend, SEND_FAILURES } from '@/services/mail'
import type { ContactCue } from '@/stores/contact-cue'
import { createDraft, sendInquiry, type Inquiry } from './contact-send'
import { ContactSent } from './contact-sent'

/** Yang perlu diketahui bagian lain tentang formulir ini. Tidak berubah di setiap ketikan. */
export type FormStatus = Omit<ContactCue, 'step'>

const EMPTY: Inquiry = { name: '', email: '', type: '', message: '', deadline: '', budget: '' }
const REQUIRED = ['name', 'email', 'message'] as const
type RequiredField = (typeof REQUIRED)[number]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MESSAGE_LIMIT = 4000
/** Sisa huruf baru ditampilkan kalau sudah mendekati batas. */
const SHOW_REMAINING = 300

/** Yang perlu diperbaiki di satu isian wajib, atau null kalau sudah benar. */
function findProblem(field: RequiredField, values: Inquiry): string | null {
  const value = values[field].trim()
  switch (field) {
    case 'name':
      return value ? null : 'Enter your name'
    case 'email':
      if (!value) return 'Enter your email'
      return EMAIL.test(value) ? null : 'Use the form name@example.com'
    case 'message':
      return value ? null : 'Write a short message'
  }
}

interface ContactFormProps {
  onStatusChange: (status: FormStatus) => void
}

export function ContactForm({ onStatusChange }: ContactFormProps) {
  const [values, setValues] = useState(EMPTY)
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set())
  const [field, setField] = useState<string | null>(null)
  const [phase, setPhase] = useState<ContactCue['phase']>('idle')
  const [failure, setFailure] = useState<string | null>(null)
  /** Terisi setelah draf email dibuka. */
  const [draft, setDraft] = useState<{ shortened: boolean } | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const trap = useRef<HTMLInputElement>(null)
  const glow = useRef<HTMLSpanElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  /** State baru berlaku di render berikutnya; ref ini menahan klik kedua yang datang lebih cepat. */
  const busy = useRef(false)

  const filled = REQUIRED.filter((name) => !findProblem(name, values)).length / REQUIRED.length
  const sent = phase === 'sent'

  useEffect(() => {
    onStatusChange({ filled, field, phase })
  }, [filled, field, phase, onStatusChange])

  // Di layar sempit jawabannya ada di bawah tombol, jadi bisa berada di luar layar.
  useEffect(() => {
    if (failure || draft) answer.current?.scrollIntoView({ block: 'nearest' })
  }, [failure, draft])

  const change = (name: keyof Inquiry, value: string) => {
    if (phase === 'sending') return
    setValues((current) => ({ ...current, [name]: value }))
    setDraft(null)
  }
  const bind = (name: keyof Inquiry) => ({
    name,
    value: values[name],
    readOnly: phase === 'sending',
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(name, event.target.value),
  })
  const bindRequired = (name: RequiredField) => {
    const problem = findProblem(name, values)
    return { ...bind(name), required: true, valid: !problem, error: visited.has(name) ? problem : null }
  }

  const openDraft = () => {
    const { url, shortened } = createDraft(values)
    window.open(url, '_self')
    setDraft({ shortened })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy.current) return
    setVisited(new Set(REQUIRED))
    const wrong = REQUIRED.find((name) => findProblem(name, values))
    if (wrong) {
      form.current?.querySelector<HTMLElement>(`[name="${wrong}"]`)?.focus()
      return
    }
    if (!canSend) {
      openDraft()
      return
    }
    busy.current = true
    setPhase('sending')
    setFailure(null)
    setDraft(null)
    const result = await sendInquiry(values, trap.current?.checked ?? false)
    busy.current = false
    setPhase(result === 'sent' ? 'sent' : 'error')
    if (result !== 'sent') setFailure(SEND_FAILURES[result])
  }

  const writeAnother = () => {
    setValues(({ name, email }) => ({ ...EMPTY, name, email }))
    setVisited(new Set())
    setPhase('idle')
    // Menunggu formulirnya bisa difokus lagi.
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[name="message"]')?.focus())
  }

  const focus = ({ target }: FocusEvent<HTMLFormElement>) => {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return
    setField(target.name)
    // Browser menganggap isian di balik judul yang menempel sudah terlihat.
    target.scrollIntoView({ block: 'nearest' })
  }
  const blur = ({ target, relatedTarget }: FocusEvent<HTMLFormElement>) => {
    const name = target.getAttribute('name') ?? ''
    if (REQUIRED.some((required) => required === name)) setVisited((current) => new Set(current).add(name))
    const next = relatedTarget instanceof HTMLInputElement || relatedTarget instanceof HTMLTextAreaElement
    if (!next || !form.current?.contains(relatedTarget)) setField(null)
  }

  /** Cahaya tembaga di tepi kartu mengikuti mouse. */
  const follow = ({ clientX, clientY, currentTarget, pointerType }: PointerEvent<HTMLDivElement>) => {
    if (pointerType !== 'mouse' || !glow.current) return
    const box = currentTarget.getBoundingClientRect()
    glow.current.style.transform = `translate3d(${clientX - box.left}px, ${clientY - box.top}px, 0)`
  }

  const remaining = MESSAGE_LIMIT - values.message.length

  return (
    <div
      onPointerMove={follow}
      className="group/card pointer-events-auto relative rounded-2xl border border-line bg-card"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -inset-px overflow-hidden rounded-2xl">
        <span ref={glow} className="absolute top-0 left-0">
          <span className="contact-glow absolute size-120 -translate-1/2 opacity-0 transition-opacity duration-500 group-hover/card:opacity-100 motion-reduce:hidden" />
        </span>
        <span className="absolute inset-px rounded-[calc(1rem-1px)] bg-card/93" />
      </div>

      <form
        ref={form}
        noValidate
        inert={sent}
        aria-label="Project message"
        onSubmit={submit}
        onFocus={focus}
        onBlur={blur}
        className={`@container relative p-5 transition duration-300 md:p-6 motion-reduce:transition-none ${
          sent ? '-translate-y-3 opacity-0' : ''
        }`}
      >
        <div className="grid gap-4 @sm:grid-cols-2 @sm:gap-x-5">
          <TextField label="Name" {...bindRequired('name')} autoComplete="name" autoCapitalize="words" maxLength={100} />
          <TextField
            label="Email"
            {...bindRequired('email')}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
          />
          <div className="@sm:col-span-2">
            <Choices
              name="type"
              label="Project type"
              options={inquiry.projectTypes}
              value={values.type}
              onChange={(value) => change('type', value)}
            />
          </div>
          <div className="@sm:col-span-2">
            <TextArea
              label="Message"
              {...bindRequired('message')}
              rows={4}
              maxLength={MESSAGE_LIMIT}
              placeholder="What do you need, and who will use it?"
              note={remaining <= SHOW_REMAINING ? `${remaining} characters left` : undefined}
            />
          </div>
          <TextField label="Deadline" {...bind('deadline')} autoComplete="off" maxLength={80} />
          <TextField label="Budget" {...bind('budget')} autoComplete="off" maxLength={80} />
        </div>

        {/* Jebakan bot: tidak terlihat dan tidak terjangkau pengunjung. */}
        <input ref={trap} type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

        <div className="mt-5 flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:gap-5">
          <SendButton label={LABELS[phase]} sending={phase === 'sending'} />
          {/* Tempatnya sudah disediakan untuk kalimat terpanjang, jadi kartunya tidak berubah tinggi. */}
          <div ref={answer} className="grid min-h-21 scroll-mb-6 content-start text-sm text-pretty text-muted @sm:min-h-16 @sm:content-center">
            <div aria-live="polite">
              {phase === 'sending' && <span className="sr-only">Sending your message</span>}
              {failure && phase === 'error' && !draft && (
                <p className="animate-settle text-fg motion-reduce:animate-none">
                  {failure} Your text is still here.{' '}
                  <button
                    type="button"
                    onClick={openDraft}
                    className="rounded font-medium underline decoration-accent decoration-2 underline-offset-4 hover:decoration-4"
                  >
                    Open it as an email draft
                  </button>
                </p>
              )}
              {draft && (
                <p className="animate-settle text-fg motion-reduce:animate-none">
                  A draft should now be open in your email app
                  {draft.shortened && ', with your long message cut short'}. Nothing is sent until you press send there.
                </p>
              )}
            </div>
            {phase !== 'error' && !draft && (
              <p>{canSend ? 'Your message is sent to me through Web3Forms.' : `Opens a draft to ${profile.email} in your email app.`}</p>
            )}
          </div>
        </div>
      </form>

      {sent && <ContactSent values={values} onWriteAnother={writeAnother} />}
    </div>
  )
}

const LABELS: Record<ContactCue['phase'], string> = {
  idle: canSend ? 'Send message' : 'Open email draft',
  sending: 'Sending',
  sent: 'Sent',
  error: 'Try again',
}
