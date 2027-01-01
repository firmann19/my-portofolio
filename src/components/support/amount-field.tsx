import { useLayoutEffect, useRef, type ChangeEvent, type Ref } from 'react'
import { support } from '@/data/support'
import { formatNumber, formatRupiah, parseRupiah } from '@/utils/rupiah'

const countDigits = (text: string) => text.replace(/\D/g, '').length

interface AmountFieldProps {
  ref: Ref<HTMLInputElement>
  /** 0 berarti masih kosong. */
  amount: number
  error: string | null
  onChange: (amount: number) => void
}

/** Nominal yang diketik sendiri, dengan titik ribuan yang mengikuti ketikan, dan tombol untuk nominal yang umum. */
export function AmountField({ ref, amount, error, onChange }: AmountFieldProps) {
  /** Jumlah angka di kanan kursor. Kursornya dikembalikan ke situ setelah titik ribuannya berpindah. */
  const caret = useRef<{ input: HTMLInputElement; digitsAfter: number } | null>(null)

  useLayoutEffect(() => {
    if (!caret.current) return
    const { input, digitsAfter } = caret.current
    caret.current = null
    let position = input.value.length
    for (let passed = 0; position > 0 && passed < digitsAfter; position--) {
      if (/\d/.test(input.value[position - 1])) passed++
    }
    input.setSelectionRange(position, position)
  })

  const change = ({ target, nativeEvent }: ChangeEvent<HTMLInputElement>) => {
    const position = target.selectionStart ?? target.value.length
    let before = target.value.slice(0, position)
    const after = target.value.slice(position)
    // Backspace tepat di kanan titik hanya menghapus titiknya, jadi angka di kirinya yang dihapus.
    const backspace = nativeEvent instanceof InputEvent && nativeEvent.inputType === 'deleteContentBackward'
    if (backspace && amount && countDigits(target.value) === String(amount).length) before = before.replace(/\d\D*$/, '')
    caret.current = { input: target, digitsAfter: countDigits(after) }
    onChange(parseRupiah(before + after))
  }

  return (
    <div className="group/field">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <label
          htmlFor="support-amount"
          className="shrink-0 font-medium transition-colors group-focus-within/field:text-accent motion-reduce:transition-none"
        >
          Amount
        </label>
        <span id="support-amount-error" aria-live="polite" className="text-right text-sm leading-tight text-danger">
          {error}
        </span>
      </div>
      <div
        className={`mt-1.5 flex items-baseline gap-2 rounded-lg border bg-bg px-3.5 outline-2 outline-offset-3 outline-transparent focus-within:outline-accent ${
          error ? 'border-danger' : 'border-field hover:border-muted'
        }`}
      >
        <span aria-hidden="true" className="text-xl font-medium text-muted">
          Rp
        </span>
        <input
          ref={ref}
          id="support-amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={amount ? formatNumber(amount) : ''}
          onChange={change}
          aria-invalid={error ? true : undefined}
          aria-describedby="support-amount-error"
          className="h-16 w-full min-w-0 bg-transparent text-3xl font-bold tracking-tight tabular-nums outline-none placeholder:text-muted/60"
        />
      </div>
      <div role="group" aria-label="Common amounts" className="mt-2 grid grid-cols-2 gap-2 @sm:grid-cols-4">
        {support.amounts.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={amount === preset}
            onClick={() => onChange(preset)}
            className="group/preset relative min-h-11 overflow-hidden rounded-lg border border-field bg-bg px-2 font-medium tabular-nums transition-transform duration-150 hover:border-muted active:scale-95 aria-pressed:border-accent motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            {/* Warna tembaganya mengembang dari tengah, sama seperti pilihan di formulir kontak. */}
            <span
              aria-hidden="true"
              className="absolute inset-0 scale-x-0 bg-accent opacity-0 transition duration-300 ease-out group-aria-pressed/preset:scale-x-100 group-aria-pressed/preset:opacity-100 motion-reduce:transition-none"
            />
            <span className="relative transition-colors duration-200 group-aria-pressed/preset:text-on-accent motion-reduce:transition-none">
              {formatRupiah(preset)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
