/** Cara pengunjung memberi dukungan dari halaman artikel. Semua isinya tampil di situs, jadi terlihat publik. */

export interface SupportAccount {
  /** Nama bank atau e-wallet. */
  label: string
  kind: 'ewallet' | 'bank'
  /** Nomor tujuan tanpa spasi. Nomor inilah yang disalin. */
  number: string
  holder: string
}

export const support = {
  /** Gambar QRIS di public/support/. Pakai QRIS tetap untuk MENERIMA uang, jangan QR dari menu Bayar. Selama kosong, pilihan QRIS tidak tampil. */
  qrisImage: '/support/qris.png',
  /** Lembar QRIS lengkap, untuk tombol unduh. */
  qrisPoster: '/support/qris-poster.jpg',
  /** Nomor QRIS usaha, tertulis di lembarnya. */
  qrisId: 'ID1026579217443',
  /** Nama yang muncul di aplikasi pembayar setelah QRIS dipindai. */
  qrisName: 'Firman Ramadhan, Service',
  /** Tombol nominal, dalam rupiah. */
  amounts: [10_000, 25_000, 50_000, 100_000],
  /** Batas nominal yang bisa diketik sendiri, dalam rupiah. */
  minAmount: 1_000,
  maxAmount: 10_000_000,
  /** Panjang pesan pendukung, dalam huruf. */
  messageLimit: 300,
}

export const supportAccounts: SupportAccount[] = [
  { label: 'DANA', kind: 'ewallet', number: '085174130891', holder: 'Firman Ramadhan' },
  { label: 'GoPay', kind: 'ewallet', number: '085174130891', holder: 'Firman Ramadhan' },
  { label: 'SeaBank', kind: 'bank', number: '901769014491', holder: 'Firman Ramadhan' },
]
