import type { ComponentProps, ReactNode } from 'react'

/** Ruang di atas isian yang difokus, supaya labelnya tidak tertutup header dan judul yang menempel. */
const SCROLL_SPACE = 'scroll-mt-10 md:scroll-mt-52 lg:scroll-mt-38'
const CONTROL =
  'peer block w-full rounded-lg border border-field bg-bg px-3.5 text-base text-fg outline-2 outline-transparent placeholder:text-muted hover:border-muted aria-invalid:border-danger'

interface FieldInfo {
  name: string
  label: string
  required?: boolean
  /** Kalimat kesalahan. Tempatnya di baris label, jadi isian di bawahnya tidak bergeser. */
  error?: string | null
  /** Isian wajib yang sudah benar mendapat tanda centang. */
  valid?: boolean
  /** Keterangan kecil di baris label, misalnya sisa huruf. */
  note?: string
}

const idOf = (name: string) => `contact-${name}`
const errorIdOf = (name: string) => `contact-${name}-error`

const describe = ({ name, required, error }: FieldInfo) => ({
  id: idOf(name),
  name,
  required,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? errorIdOf(name) : undefined,
})

export function TextField({ label, error, valid, note, ...control }: FieldInfo & ComponentProps<'input'>) {
  const info = { name: control.name, required: control.required, label, error, valid, note }
  return (
    <Frame {...info}>
      <input type="text" {...control} {...describe(info)} className={`${CONTROL} ${SCROLL_SPACE} h-12`} />
    </Frame>
  )
}

export function TextArea({ label, error, valid, note, ...control }: FieldInfo & ComponentProps<'textarea'>) {
  const info = { name: control.name, required: control.required, label, error, valid, note }
  return (
    <Frame {...info}>
      <textarea {...control} {...describe(info)} className={`${CONTROL} ${SCROLL_SPACE} min-h-28 resize-y py-2.5 leading-normal`} />
    </Frame>
  )
}

function Frame({ name, label, required, error, valid = false, note, children }: FieldInfo & { children: ReactNode }) {
  return (
    <div className="group/field min-w-0">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <label
          htmlFor={idOf(name)}
          className="shrink-0 font-medium transition-colors group-focus-within/field:text-accent motion-reduce:transition-none"
        >
          {label}
          {!required && <Optional />}
        </label>
        {error ? (
          <span id={errorIdOf(name)} className="text-right text-sm leading-tight text-danger">
            {error}
          </span>
        ) : note ? (
          <span className="text-right text-sm text-muted">{note}</span>
        ) : (
          required && <Check shown={valid} />
        )}
      </div>
      <div className="relative mt-1.5">
        {children}
        <FocusFrame />
      </div>
    </div>
  )
}

/** Bingkai fokus yang merapat ke isian yang sedang dipakai. */
function FocusFrame() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1 scale-x-[1.02] scale-y-[1.12] rounded-xl border-2 border-accent opacity-0 transition duration-250 ease-out peer-focus:scale-100 peer-focus:opacity-100 motion-reduce:transition-none"
    />
  )
}

function Check({ shown }: { shown: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`size-4 shrink-0 fill-none stroke-accent stroke-[2.2] transition duration-300 ease-out [stroke-linecap:round] [stroke-linejoin:round] motion-reduce:transition-none ${
        shown ? '' : 'scale-0 -rotate-45 opacity-0'
      }`}
    >
      <path d="m3 8.5 3.2 3.2L13 5" />
    </svg>
  )
}

function Optional() {
  return <span className="font-normal text-muted"> (optional)</span>
}

interface ChoicesProps {
  name: string
  label: string
  required?: boolean
  options: string[]
  value: string
  onChange: (value: string) => void
}

/** Pilihan tunggal. Isinya radio biasa, jadi tombol panah dan pembaca layar bekerja seperti biasa. */
export function Choices({ name, label, required, options, value, onChange }: ChoicesProps) {
  return (
    <fieldset className="group/field min-w-0">
      <legend className="font-medium transition-colors group-focus-within/field:text-accent motion-reduce:transition-none">
        {label}
        {!required && <Optional />}
      </legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option}
            className="group/chip relative inline-flex min-h-11 cursor-pointer items-center overflow-hidden rounded-lg border border-field bg-bg px-2.5 outline-offset-3 outline-accent transition-transform duration-150 select-none hover:border-muted active:scale-95 has-checked:border-accent has-focus-visible:outline-3 motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className={`peer absolute inset-0 m-0 cursor-pointer appearance-none opacity-0 ${SCROLL_SPACE}`}
            />
            {/* Warna tembaganya mengembang dari tengah. */}
            <span
              aria-hidden="true"
              className="absolute inset-0 scale-x-0 bg-accent opacity-0 transition duration-300 ease-out peer-checked:scale-x-100 peer-checked:opacity-100 motion-reduce:transition-none"
            />
            <span className="relative transition-colors duration-200 peer-checked:text-on-accent motion-reduce:transition-none">
              {option}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
