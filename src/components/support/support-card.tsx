import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { TextArea, TextField } from '@/components/ui/form-field'
import { support } from '@/data/support'
import { formatRupiah } from '@/utils/rupiah'
import { AmountField } from './amount-field'
import { PayDetails } from './pay-details'
import { SupportNote } from './support-note'
import { findAmountProblem, payMethods, supporterName, type SupportOrder } from './support-order'

const EMPTY: SupportOrder = { amount: 0, name: '', message: '', method: payMethods[0]?.method ?? 'bank' }
/** Sisa huruf baru ditampilkan kalau sudah mendekati batas. */
const SHOW_REMAINING = 80

type Stage = 'amount' | 'pay' | 'sent'

interface SupportCardProps {
  /** Judul artikel, atau nama halaman tempat kartunya berada. */
  source: string
  /** Dipanggil saat catatannya terkirim (true) dan saat kartunya dimulai lagi (false). */
  onSentChange: (sent: boolean) => void
}

/**
 * Dukungan dalam tiga langkah: nominal dan pesan, cara bayar, lalu catatan lewat email. Langkah pertama terlipat
 * menjadi satu baris setelah selesai. Yang diisi bertahan saat pengunjung kembali, tetapi tidak disimpan di browser.
 */
export function SupportCard({ source, onSentChange }: SupportCardProps) {
  const [order, setOrder] = useState(EMPTY)
  const [stage, setStage] = useState<Stage>('amount')
  const [checked, setChecked] = useState(false)
  const [sending, setSending] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const amountInput = useRef<HTMLInputElement>(null)
  const payTitle = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)

  const problem = findAmountProblem(order.amount)
  const change = (part: Partial<SupportOrder>) => setOrder((current) => ({ ...current, ...part }))

  const go = (next: Stage) => {
    moved.current = next !== 'sent'
    setStage(next)
    onSentChange(next === 'sent')
  }

  // Tinggi kartunya berubah, jadi awalnya dikembalikan ke layar sebelum fokusnya pindah.
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    if (card.current && card.current.getBoundingClientRect().top < 64) {
      card.current.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    const target = stage === 'pay' ? payTitle.current : amountInput.current
    target?.focus({ preventScroll: true })
  }, [stage])

  const submitAmount = (event: FormEvent) => {
    event.preventDefault()
    setChecked(true)
    if (problem) amountInput.current?.focus()
    else go('pay')
  }

  const restart = () => {
    setOrder(({ name, method }) => ({ ...EMPTY, name, method }))
    setChecked(false)
    go('amount')
  }

  const started = stage !== 'amount'
  const remaining = support.messageLimit - order.message.length

  return (
    <div
      ref={card}
      className="@container relative scroll-mt-24 divide-y divide-line rounded-2xl border border-line bg-card"
    >
      <Step title="Choose an amount" state={started ? 'done' : 'current'} lit={!problem}>
        {started ? (
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 text-muted">
              {formatRupiah(order.amount)} from <span className="wrap-anywhere">{supporterName(order)}</span>
            </p>
            {stage === 'pay' && (
              <button
                type="button"
                disabled={sending}
                onClick={() => go('amount')}
                className="-mx-2 -my-2 inline-flex min-h-11 items-center rounded-lg px-2 font-medium underline decoration-accent decoration-2 underline-offset-4 hover:decoration-4 disabled:opacity-50"
              >
                Change
              </button>
            )}
          </div>
        ) : (
          <form noValidate onSubmit={submitAmount} className="grid gap-4">
            <AmountField
              ref={amountInput}
              amount={order.amount}
              error={checked ? problem : null}
              onChange={(amount) => change({ amount })}
            />
            <TextField
              label="Name"
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={60}
              placeholder="Anonymous"
              value={order.name}
              onChange={({ target }) => change({ name: target.value })}
            />
            <TextArea
              label="Message"
              name="message"
              rows={3}
              maxLength={support.messageLimit}
              value={order.message}
              onChange={({ target }) => change({ message: target.value })}
              note={remaining <= SHOW_REMAINING ? `${remaining} characters left` : undefined}
            />
            <button
              type="submit"
              className="min-h-13 justify-self-start rounded-lg bg-accent px-6 text-lg font-medium text-on-accent transition duration-150 hover:bg-fg hover:text-bg active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 max-sm:justify-self-stretch"
            >
              Continue
            </button>
          </form>
        )}
      </Step>

      <Step title="Send it" titleRef={payTitle} state={stage === 'sent' ? 'done' : started ? 'current' : 'waiting'}>
        {started && (
          <PayDetails amount={order.amount} method={order.method} onMethodChange={(method) => change({ method })} />
        )}
      </Step>

      <Step title="Tell me about it" optional={stage !== 'sent'} state={stage === 'sent' ? 'done' : started ? 'current' : 'waiting'} last>
        {started && (
          <SupportNote
            order={order}
            source={source}
            sent={stage === 'sent'}
            onSendingChange={setSending}
            onSent={() => go('sent')}
            onRestart={restart}
          />
        )}
      </Step>
    </div>
  )
}

interface StepProps {
  title: string
  state: 'waiting' | 'current' | 'done'
  optional?: boolean
  /** Titiknya terisi sebelum langkahnya selesai. */
  lit?: boolean
  last?: boolean
  titleRef?: React.Ref<HTMLHeadingElement>
  children: ReactNode
}

/** Satu langkah dengan titiknya sendiri di garis komit. Setelah selesai, pulsa tembaga berjalan ke titik berikutnya. */
function Step({ title, state, optional, lit = false, last = false, titleRef, children }: StepProps) {
  const done = state === 'done'
  return (
    <section className="group/step relative p-5 md:p-6" data-state={state}>
      <span aria-hidden="true" className="support-rail absolute h-full">
        {!last && (
          <span className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 overflow-hidden">
            <span
              className={`absolute inset-0 origin-top bg-accent transition-transform duration-500 ease-in-out motion-reduce:transition-none ${
                done ? '' : 'scale-y-0'
              }`}
            />
          </span>
        )}
        {!last && done && (
          <span className="support-pulse absolute inset-0 motion-reduce:hidden">
            <span className="absolute top-full left-0 size-3 -translate-1/2 rounded-full bg-accent shadow-[0_0_14px_3px_var(--accent)]" />
          </span>
        )}
        <span className="absolute top-0 left-0 size-4 -translate-1/2 rounded-full border-2 border-muted bg-bg md:size-5">
          <span
            className={`absolute -inset-0.5 rounded-full bg-accent transition-transform duration-300 ease-out motion-reduce:transition-none ${
              done || lit ? '' : 'scale-0'
            }`}
          />
        </span>
        {state === 'current' && (
          <span className="absolute top-0 left-0 size-7 -translate-1/2 rounded-full border-2 border-accent md:size-8" />
        )}
      </span>

      <h3
        ref={titleRef}
        tabIndex={titleRef ? -1 : undefined}
        className={`text-xl leading-7 font-bold tracking-tight outline-none ${state === 'waiting' ? 'text-muted' : ''}`}
      >
        {title}
        {optional && <span className="text-base font-normal tracking-normal text-muted"> (optional)</span>}
      </h3>
      {state !== 'waiting' && <div className={done && !last ? 'mt-1' : 'mt-4'}>{children}</div>}
    </section>
  )
}
