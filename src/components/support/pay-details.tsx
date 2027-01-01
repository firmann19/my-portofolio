import { useRef, type ReactNode } from 'react'
import { CopyButton } from '@/components/ui/copy-button'
import { profile } from '@/data/portfolio'
import { support, supportAccounts, type SupportAccount } from '@/data/support'
import { formatRupiah } from '@/utils/rupiah'
import { payMethods, type PayMethod } from './support-order'

interface PayDetailsProps {
  amount: number
  method: PayMethod
  onMethodChange: (method: PayMethod) => void
}

/**
 * Langkah kedua: ke mana uangnya dikirim. Kalau nanti memakai payment gateway, cukup komponen ini dan SupportNote
 * yang diganti; nominal, nama, dan pesannya sudah disimpan di support-card.tsx.
 */
export function PayDetails({ amount, method, onMethodChange }: PayDetailsProps) {
  const value = useRef<HTMLSpanElement>(null)
  const chosen = payMethods.findIndex((option) => option.method === method)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div>
          <p className="text-sm text-muted">You send</p>
          <p className="animate-settle text-3xl leading-tight font-bold tracking-tight tabular-nums motion-reduce:animate-none @sm:text-4xl">
            <span ref={value}>{formatRupiah(amount)}</span>
          </p>
        </div>
        <CopyButton text={String(amount)} name="amount" source={value} />
      </div>

      <fieldset className="mt-5 min-w-0">
        <legend className="sr-only">Payment method</legend>
        <div
          className="relative grid auto-cols-fr grid-flow-col rounded-lg border border-field bg-bg"
          style={{ '--methods': payMethods.length } as React.CSSProperties}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-[calc(100%/var(--methods))] rounded-[calc(0.5rem-1px)] bg-accent transition-transform duration-300 ease-[cubic-bezier(0.3,1.2,0.4,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(${chosen * 100}%)` }}
          />
          {payMethods.map((option) => (
            <label
              key={option.method}
              className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-1.5 text-center leading-tight font-medium outline-offset-3 outline-accent select-none has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name="method"
                checked={method === option.method}
                onChange={() => onMethodChange(option.method)}
                className="peer absolute inset-0 m-0 cursor-pointer appearance-none opacity-0"
              />
              <span className="transition-colors duration-200 peer-checked:text-on-accent motion-reduce:transition-none">
                {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div key={method} className="mt-5 animate-settle motion-reduce:animate-none">
        {method === 'qris' ? <Qris /> : <Transfer kind={method} />}
      </div>
    </>
  )
}

const posterName = `qris-${profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`

function Qris() {
  return (
    <>
      <div className="grid gap-5 @md:grid-cols-[auto_1fr] @md:gap-6">
        {/* Selalu di atas putih dan tanpa hiasan, juga di tema gelap, supaya bisa dipindai. */}
        <div className="w-full max-w-72 justify-self-center overflow-hidden rounded-xl border border-line bg-white @sm:p-1 @md:w-66">
          <img src={support.qrisImage} alt={`QRIS code of ${support.qrisName}`} width={540} height={540} className="block h-auto w-full" />
        </div>
        {/* Di HP ini dibaca sebelum kodenya: layar sendiri tidak bisa dipindai. */}
        <div className="@max-md:order-first">
          <p className="text-pretty text-muted">Works with any Indonesian bank or e-wallet app that supports QRIS.</p>
          <p className="mt-3 text-pretty">
            <span className="font-bold">On a phone?</span> Download the QR, then choose it from the gallery in your app.
          </p>
          <a
            href={support.qrisPoster}
            download={posterName}
            className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-field px-4 font-medium transition-colors hover:border-accent motion-reduce:transition-none"
          >
            Download the QR
          </a>
          <p className="mt-4 text-sm text-muted @max-md:hidden">NMID {support.qrisId}</p>
        </div>
      </div>
      <p className="mt-2 text-center text-sm text-muted @md:hidden">NMID {support.qrisId}</p>
      <Steps holder={support.qrisName}>
        <li>Scan the code with your app and enter the amount.</li>
      </Steps>
    </>
  )
}

/** Nomor yang sama hanya ditulis sekali, misalnya untuk dua e-wallet. */
function groupByNumber(kind: SupportAccount['kind']) {
  const groups = new Map<string, { number: string; holder: string; labels: string[] }>()
  for (const { kind: type, label, number, holder } of supportAccounts) {
    if (type !== kind) continue
    const group = groups.get(number)
    if (group) group.labels.push(label)
    else groups.set(number, { number, holder, labels: [label] })
  }
  return [...groups.values()]
}

function Transfer({ kind }: { kind: SupportAccount['kind'] }) {
  const groups = groupByNumber(kind)
  const names = groups.flatMap(({ labels }) => labels).join(' or ')
  const holders = [...new Set(groups.map(({ holder }) => holder))].join(' or ')
  return (
    <>
      <div className="grid gap-3">
        {groups.map(({ number, holder, labels }) => (
          <AccountNumber key={number} number={number} holder={holder} label={labels.join(' and ')} />
        ))}
      </div>
      <Steps holder={holders}>
        {kind === 'ewallet' ? (
          <li>Copy the number, then open {names} and send to it.</li>
        ) : (
          <li>Copy the number, then open your banking app and choose a transfer to {names}.</li>
        )}
        <li>Enter the amount.</li>
      </Steps>
    </>
  )
}

function AccountNumber({ number, holder, label }: { number: string; holder: string; label: string }) {
  const digits = useRef<HTMLSpanElement>(null)
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-line bg-bg p-4">
      <div>
        <p className="font-medium text-accent">{label}</p>
        <p className="mt-0.5 text-2xl leading-tight font-bold tracking-tight tabular-nums @sm:text-3xl">
          <span className="sr-only select-none">{[...number].join(' ')}</span>
          {/* Jaraknya dari margin, bukan spasi, jadi nomor yang diblok lalu disalin tetap hanya angka. */}
          <span ref={digits} aria-hidden="true">
            {number.match(/.{1,4}/g)?.map((part, index) => (
              <span key={index} className="not-last:mr-[0.3em]">
                {part}
              </span>
            ))}
          </span>
        </p>
        <p className="mt-0.5 text-muted">{holder}</p>
      </div>
      <CopyButton text={number} name={`${label} number`} source={digits} className="@max-sm:w-full" />
    </div>
  )
}

function Steps({ holder, children }: { holder: string; children: ReactNode }) {
  return (
    <ol className="mt-4 list-decimal space-y-1 pl-5 text-muted marker:text-accent">
      {children}
      <li className="text-fg">
        Check that the name shown is <strong className="font-bold">{holder}</strong> before you send.
      </li>
    </ol>
  )
}
