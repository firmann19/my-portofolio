const listeners = new Set<() => void>()

/**
 * Dipanggil begitu Lenis menggeser halaman, sebelum event scroll-nya sampai. Dengan ini benda 3D yang ikut tergulir
 * tidak tertinggal satu frame dari teksnya. Mengembalikan fungsi untuk berhenti.
 */
export function onSmoothScroll(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const emitSmoothScroll = () => listeners.forEach((listener) => listener())
