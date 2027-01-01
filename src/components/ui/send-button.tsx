interface SendButtonProps {
  label: string
  sending: boolean
}

/** Tombol kirim formulir. Tetap bisa difokus selama mengirim, supaya pengguna keyboard tidak kehilangan tempatnya. */
export function SendButton({ label, sending }: SendButtonProps) {
  return (
    <button
      type="submit"
      aria-disabled={sending || undefined}
      className="group/send relative inline-flex min-h-13 shrink-0 items-center justify-center gap-2.5 overflow-hidden rounded-lg bg-accent px-6 text-lg font-medium text-on-accent transition-transform duration-150 active:scale-[0.97] aria-disabled:cursor-default aria-disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 @sm:min-w-52"
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 origin-left scale-x-0 bg-fg transition-transform duration-300 ease-out group-hover/send:scale-x-100 group-aria-disabled/send:scale-x-0 motion-reduce:transition-none"
      />
      <span className="relative transition-colors duration-200 group-hover/send:text-bg group-aria-disabled/send:text-on-accent motion-reduce:transition-none">
        {label}
      </span>
      <span aria-hidden="true" className="relative grid size-5 overflow-hidden">
        <svg
          viewBox="0 0 20 20"
          className={`size-5 fill-none stroke-current stroke-2 transition duration-300 [stroke-linecap:round] [stroke-linejoin:round] group-hover/send:text-bg group-aria-disabled/send:text-on-accent motion-reduce:transition-none ${
            sending ? 'animate-fly motion-reduce:animate-none' : ''
          }`}
        >
          <path d="M3 10h13M11 5l5 5-5 5" />
        </svg>
      </span>
      {sending && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-1 w-1/3 animate-sweep bg-on-accent motion-reduce:hidden"
        />
      )}
    </button>
  )
}
