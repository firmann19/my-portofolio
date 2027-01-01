import { inquiry, profile } from '@/data/portfolio'

/** null kalau nomor WhatsApp belum diisi. */
export function getWhatsappUrl(): string | null {
  // wa.me hanya menerima angka dengan kode negara, jadi 0812... diubah menjadi 62812...
  const number = profile.whatsapp.replace(/\D/g, '').replace(/^0/, '62')
  const message = `Hi ${profile.name},\n\n${inquiry.opening}`
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null
}
