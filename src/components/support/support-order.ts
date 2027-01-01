import { support, supportAccounts, type SupportAccount } from '@/data/support'
import { createMailDraft, sendMail, tidy } from '@/services/mail'
import { formatRupiah } from '@/utils/rupiah'

export type PayMethod = 'qris' | SupportAccount['kind']

/** Semua yang dipilih pengunjung di kartu dukungan. Hanya ada di memori halaman. */
export interface SupportOrder {
  amount: number
  name: string
  message: string
  method: PayMethod
}

const LABELS: Record<PayMethod, string> = { qris: 'QRIS', ewallet: 'E-wallet', bank: 'Bank transfer' }

/** Cara bayar yang datanya sudah ada di src/data/support.ts. */
export const payMethods = (['qris', 'ewallet', 'bank'] as const)
  .filter((method) => (method === 'qris' ? support.qrisImage : supportAccounts.some(({ kind }) => kind === method)))
  .map((method) => ({ method, label: LABELS[method] }))

/** Yang salah dengan nominalnya, atau null kalau bisa dipakai. */
export function findAmountProblem(amount: number): string | null {
  if (!amount) return 'Enter an amount'
  if (amount < support.minAmount) return `Enter at least ${formatRupiah(support.minAmount)}`
  if (amount > support.maxAmount) return `The limit is ${formatRupiah(support.maxAmount)}`
  return null
}

export const supporterName = ({ name }: SupportOrder) => tidy(name) || 'Anonymous'

const details = (order: SupportOrder, source: string) => ({
  Amount: formatRupiah(order.amount),
  Method: LABELS[order.method],
  'Sent from': source,
})

/** `source`: judul artikel, atau nama halaman tempat kartunya berada. */
export function sendSupportNote(order: SupportOrder, source: string, trapped: boolean) {
  const name = supporterName(order)
  const message = tidy(order.message) || '(no message)'
  return sendMail({ subject: `Support from ${name}`, name, message, ...details(order, source) }, trapped)
}

export function createSupportDraft(order: SupportOrder, source: string) {
  const name = supporterName(order)
  return createMailDraft(`Support from ${name}`, tidy(order.message), (message) => [
    message,
    Object.entries(details(order, source))
      .map(([label, value]) => `${label}: ${value}`)
      .join('\n'),
    name,
  ])
}
