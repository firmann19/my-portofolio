/** Yang sedang terjadi di bagian Contact. Dikirim halaman ke adegan 3D supaya bendanya ikut bereaksi. */
export interface ContactCue {
  /** Yang sedang dibaca: 0 formulir, lalu 1 dan seterusnya urut sesuai processSteps. */
  step: number
  /** Isian wajib yang sudah benar, dari 0 sampai 1. */
  filled: number
  /** Isian yang sedang difokus, atau null. */
  field: string | null
  /** 'sent' hanya setelah layanan pengirim menyatakan pesannya diterima. */
  phase: 'idle' | 'sending' | 'sent' | 'error'
}

export const CONTACT_IDLE: ContactCue = { step: 0, filled: 0, field: null, phase: 'idle' }
