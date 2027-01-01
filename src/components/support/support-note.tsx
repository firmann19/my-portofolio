import { useEffect, useRef, useState, type FormEvent } from 'react'
import { SendButton } from '@/components/ui/send-button'
import { profile } from '@/data/portfolio'
import { canSend, SEND_FAILURES } from '@/services/mail'
import { formatRupiah } from '@/utils/rupiah'
import { createSupportDraft, sendSupportNote, supporterName, type SupportOrder } from './support-order'

interface SupportNoteProps {
  order: SupportOrder
  /** Judul artikel, atau nama halaman tempat kartunya berada. */
  source: string
  sent: boolean
  onSendingChange: (sending: boolean) => void
  onSent: () => void
  onRestart: () => void
}

/**
 * Langkah ketiga, boleh dilewati: memberi tahu lewat email. Situs ini tidak bisa memeriksa transfernya, jadi tidak
 * pernah menulis bahwa uangnya sudah diterima.
 */
export function SupportNote({ order, source, sent, onSendingChange, onSent, onRestart }: SupportNoteProps) {
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [draftOpened, setDraftOpened] = useState(false)
  const trap = useRef<HTMLInputElement>(null)
  const thanks = useRef<HTMLParagraphElement>(null)
  /** State baru berlaku di render berikutnya; ref ini menahan klik kedua yang datang lebih cepat. */
  const busy = useRef(false)

  useEffect(() => {
    if (sent) thanks.current?.focus()
  }, [sent])

  const openDraft = () => {
    window.open(createSupportDraft(order, source).url, '_self')
    setDraftOpened(true)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy.current) return
    if (!canSend) return openDraft()
    busy.current = true
    setSending(true)
    onSendingChange(true)
    setFailure(null)
    setDraftOpened(false)
    const result = await sendSupportNote(order, source, trap.current?.checked ?? false)
    busy.current = false
    setSending(false)
    onSendingChange(false)
    if (result === 'sent') onSent()
    else setFailure(SEND_FAILURES[result])
  }

  if (sent) {
    return (
      <div className="relative animate-settle [animation-delay:350ms] motion-reduce:animate-none max-lg:pr-26">
        <p ref={thanks} tabIndex={-1} className="text-3xl leading-tight whitespace-nowrap font-bold tracking-tight outline-none">
          Thank you
        </p>
        <p className="mt-1.5 text-pretty text-muted">Your note was sent. I check the transfer myself.</p>
        <button
          type="button"
          onClick={onRestart}
          className="-mx-2 mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-left font-medium underline decoration-accent decoration-2 underline-offset-4 hover:decoration-4"
        >
          Write another note
        </button>
        {/* Di layar sempit Arka di atas kartu sudah lewat, jadi ia muncul lagi di sini. */}
        <span aria-hidden="true" className="absolute right-0 -bottom-5 h-36 w-24 overflow-hidden md:-bottom-6 lg:hidden">
          <img
            src="/blog/astronaut-thanks.webp"
            alt=""
            width={386}
            height={901}
            className="support-thanks absolute top-2 left-0 h-auto w-full"
          />
        </span>
      </div>
    )
  }

  const message = order.message.trim()
  return (
    <form onSubmit={submit}>
      <p className="text-pretty text-muted">
        After the transfer, you can let me know by email. It sends {formatRupiah(order.amount)}, the name{' '}
        <span className="wrap-anywhere text-fg">{supporterName(order)}</span>
        {message ? ', and your message.' : ', and no message.'}
      </p>
      {/* Jebakan bot: tidak terlihat dan tidak terjangkau pengunjung. */}
      <input ref={trap} type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="mt-4 flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:gap-5">
        <SendButton label={sending ? 'Sending' : failure ? 'Try again' : canSend ? 'I have sent it' : 'Open email draft'} sending={sending} />
        <div className="text-sm text-pretty text-muted">
          <div aria-live="polite">
            {sending && <span className="sr-only">Sending your note</span>}
            {failure && !draftOpened && (
              <p className="animate-settle text-fg motion-reduce:animate-none">
                {failure} This does not affect your transfer.{' '}
                <button
                  type="button"
                  onClick={openDraft}
                  className="rounded font-medium underline decoration-accent decoration-2 underline-offset-4 hover:decoration-4"
                >
                  Open it as an email draft
                </button>
              </p>
            )}
            {draftOpened && (
              <p className="animate-settle text-fg motion-reduce:animate-none">
                A draft should now be open in your email app. Nothing is sent until you press send there.
              </p>
            )}
          </div>
          {!failure && !draftOpened && (
            <p>{canSend ? 'Your note is sent to me through Web3Forms.' : `Opens a draft to ${profile.email} in your email app.`}</p>
          )}
        </div>
      </div>
    </form>
  )
}
