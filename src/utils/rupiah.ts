const grouped = new Intl.NumberFormat('id-ID')

export const formatNumber = (amount: number) => grouped.format(amount)
export const formatRupiah = (amount: number) => `Rp${formatNumber(amount)}`

/**
 * Angka dari yang diketik atau ditempel: "25.000", "Rp 25.000", "25,000", dan "25.000,00" semuanya 25000.
 * Yang tidak berisi angka menjadi 0.
 */
export function parseRupiah(text: string): number {
  const whole = text
    // Sen di belakang koma, seperti di aplikasi bank Indonesia.
    .replace(/,\d{0,2}\s*$/, '')
    // Sen di belakang titik, hanya kalau angka di depannya jelas tidak dikelompokkan.
    .replace(/^(\D*\d{4,})\.\d{2}\s*$/, '$1')
  return Number(whole.replace(/\D/g, '').slice(0, 15))
}
