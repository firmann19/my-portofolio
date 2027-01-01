import { contactFormKey, profile } from '@/data/portfolio'

/**
 * Pengiriman email lewat Web3Forms, dipakai formulir kontak dan catatan dukungan di blog. Untuk memakai layanan lain,
 * cukup ganti sendMail.
 */

/** 'sent' hanya kalau layanannya menyatakan pesan diterima. Yang lain adalah alasan gagalnya. */
export type SendResult = 'sent' | 'offline' | 'timeout' | 'busy' | 'rejected' | 'failed'

/** Kalimat untuk pengunjung kalau pengirimannya gagal. */
export const SEND_FAILURES: Record<Exclude<SendResult, 'sent'>, string> = {
  offline: 'Not sent: there is no connection to the mail service.',
  timeout: 'The mail service did not answer in time, so your message may not have been sent.',
  busy: 'Not sent: the mail service is getting too many messages. Please wait a minute.',
  rejected: 'Not sent: the mail service did not accept the message.',
  failed: 'Not sent: the mail service has a problem.',
}

const ENDPOINT = 'https://api.web3forms.com/submit'
const TIMEOUT_MS = 15_000
/** Aplikasi email di Windows sering menolak tautan yang lebih panjang dari sekitar 2000 huruf. */
const DRAFT_LIMIT = 1900

/** Tanpa kunci, formulir membuka draf di aplikasi email pengunjung. */
export const canSend = contactFormKey.trim() !== ''

if (import.meta.env.DEV && !import.meta.env.SSR && !canSend) {
  console.info('contactFormKey di src/data/portfolio.ts masih kosong: formulir membuka draf email. Lihat README.')
}

/** Spasi di ujung dibuang, begitu juga separuh emoji yang tersisa kalau teksnya terpotong batas panjang. */
export const tidy = (text: string) => text.replace(/\p{Surrogate}/gu, '').trim()

/**
 * Nama kolom tampil apa adanya di email. `subject`, `name`, dan `email` punya arti khusus di Web3Forms; `email`
 * menjadi alamat balasan. `trapped`: jebakan bot-nya tercentang.
 */
export async function sendMail(fields: Record<string, string>, trapped: boolean): Promise<SendResult> {
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: contactFormKey.trim(), ...fields, botcheck: trapped }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.status === 429) return 'busy'
    if (response.status === 400) return 'rejected'
    if (response.status !== 200) return 'failed'
    const answer: unknown = await response.json()
    return typeof answer === 'object' && answer !== null && 'success' in answer && answer.success === true
      ? 'sent'
      : 'failed'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') return 'timeout'
    // fetch melempar TypeError kalau tidak ada sambungan; jawaban yang bukan JSON melempar SyntaxError.
    return error instanceof TypeError ? 'offline' : 'failed'
  }
}

export interface Draft {
  url: string
  /** true kalau pesannya dipotong supaya tautannya tidak terlalu panjang. */
  shortened: boolean
}

/** Tautan mailto. `write` menyusun paragraf emailnya dari pesan, yang dipotong kalau tautannya terlalu panjang. */
export function createMailDraft(subject: string, message: string, write: (message: string) => string[]): Draft {
  const build = (text: string) => {
    const body = [`Hi ${profile.name},`, ...write(text)].filter(Boolean).join('\n\n')
    return `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`
  }

  const full = build(message)
  if (full.length <= DRAFT_LIMIT) return { url: full, shortened: false }
  // Dipotong per huruf utuh, supaya emoji tidak terbelah.
  const letters = Array.from(message)
  let low = 0
  let high = letters.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (build(`${letters.slice(0, middle).join('')} [...]`).length <= DRAFT_LIMIT) low = middle
    else high = middle - 1
  }
  return { url: build(`${letters.slice(0, low).join('')} [...]`), shortened: true }
}
