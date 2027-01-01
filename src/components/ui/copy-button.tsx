import { useEffect, useRef, useState, type RefObject } from 'react'
import { copyText } from '@/utils/copy-text'

type Result = 'idle' | 'copied' | 'blocked'

const SHOWN_MS = 2400

interface CopyButtonProps {
  /** Yang disalin, tanpa titik atau spasi. */
  text: string
  /** Nama benda yang disalin, misalnya "SeaBank number". */
  name: string
  /** Teks di halaman yang diblok kalau browser tidak mengizinkan penyalinan. */
  source: RefObject<HTMLElement | null>
  className?: string
}

export function CopyButton({ text, name, source, className = '' }: CopyButtonProps) {
  const [result, setResult] = useState<Result>('idle')
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = async () => {
    window.clearTimeout(timer.current)
    const copied = await copyText(text)
    setResult(copied ? 'copied' : 'blocked')
    if (copied) timer.current = window.setTimeout(() => setResult('idle'), SHOWN_MS)
    else if (source.current) window.getSelection()?.selectAllChildren(source.current)
  }

  const copied = result === 'copied'
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${name}`}
        className={`relative inline-flex min-h-11 min-w-26 shrink-0 items-center justify-center overflow-hidden rounded-lg border px-3 font-medium transition-colors duration-200 motion-reduce:transition-none ${
          copied ? 'border-accent text-on-accent' : 'border-field hover:border-accent'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-0 origin-left bg-accent transition-transform duration-300 ease-out motion-reduce:transition-none ${
            copied ? '' : 'scale-x-0'
          }`}
        />
        <span className="relative inline-flex items-center gap-2">
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="size-4 fill-none stroke-current stroke-[1.6] [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <path d={copied ? 'm3 8.5 3.2 3.2L13 5' : 'M5.5 5.5h8v8h-8zM10.5 2.5h-8v8'} />
          </svg>
          {copied ? 'Copied' : 'Copy'}
        </span>
      </button>
      <span aria-live="polite" className={result === 'blocked' ? 'max-w-44 text-sm leading-tight' : 'sr-only'}>
        {copied && `${name} copied`}
        {result === 'blocked' && 'Copying is blocked here. It is selected, so you can copy it yourself.'}
      </span>
    </div>
  )
}
