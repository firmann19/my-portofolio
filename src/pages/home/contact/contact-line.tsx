import type { Ref } from 'react'

/** Satu ruas garis. `share`: bagian yang sudah berwarna tembaga, dari 0 sampai 1. `tail`: diisi contact-motion.ts. */
export function Line({ className, share, tail = false }: { className: string; share?: number; tail?: boolean }) {
  return (
    <span aria-hidden="true" className={`absolute left-[7px] w-0.5 bg-line md:left-[11px] ${className}`}>
      {share !== undefined && (
        <span
          className="absolute inset-0 origin-top bg-accent transition-transform duration-600 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleY(${share})` }}
        />
      )}
      {tail && <span data-part="tail" className="absolute inset-0 origin-top bg-accent" />}
    </span>
  )
}

/** Titik di garis. `done`: pesannya terkirim, titiknya menjadi tanda centang. `late`: menunggu cahayanya sampai. */
export function Node({ lit, done = false, late = false }: { lit: boolean; done?: boolean; late?: boolean }) {
  return (
    <span
      data-part="node"
      aria-hidden="true"
      className="absolute top-6 left-0 grid size-4 place-items-center rounded-full border-2 border-muted bg-bg md:left-0.5 md:size-5"
    >
      <span
        className={`absolute -inset-0.5 rounded-full bg-accent transition-transform duration-300 motion-reduce:transition-none ${
          late && lit ? 'delay-900' : ''
        } ${lit ? '' : 'scale-0'}`}
      />
      <svg
        viewBox="0 0 16 16"
        className={`relative size-3 fill-none stroke-on-accent stroke-[2.6] transition duration-300 ease-out [stroke-linecap:round] [stroke-linejoin:round] motion-reduce:transition-none ${
          done ? 'delay-150' : 'scale-0 opacity-0'
        }`}
      >
        <path d="m3 8.5 3.2 3.2L13 5" />
      </svg>
    </span>
  )
}

interface MarkerProps {
  ref: Ref<HTMLSpanElement>
  /** Sedang di samping sebuah isian, bukan di titik. */
  compact: boolean
  sending: boolean
  /** Perjalanan jauh setelah terkirim, jadi lebih lambat. */
  far: boolean
}

/** Cincin yang berjalan di garis dan menunjukkan apa yang sedang diperhatikan. */
export function Marker({ ref, compact, sending, far }: MarkerProps) {
  const ease = 'transition-transform ease-[cubic-bezier(0.3,1.2,0.4,1)] motion-reduce:transition-none'
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 block h-0 w-4 md:w-6 motion-reduce:transition-none ${
        far ? 'transition-transform duration-900 ease-in-out' : `${ease} duration-500`
      }`}
    >
      <span
        className={`absolute top-0 left-1/2 h-0.5 w-6 origin-left -translate-y-1/2 bg-accent transition-transform duration-300 ease-out md:w-10 motion-reduce:transition-none ${
          compact ? 'delay-150' : 'scale-x-0'
        }`}
      />
      <span className="absolute top-0 left-1/2 size-7 -translate-1/2 md:size-8">
        <span className={`absolute inset-0 rounded-full border-2 border-accent duration-300 ${ease} ${compact ? 'scale-0' : ''}`} />
        <span className={`absolute inset-2 rounded-full bg-accent duration-300 md:inset-2.5 ${ease} ${compact ? '' : 'scale-0'}`} />
        {sending && <span className="absolute inset-0 animate-ripple rounded-full border-2 border-accent motion-reduce:hidden" />}
      </span>
    </span>
  )
}
