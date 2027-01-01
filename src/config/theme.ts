export type Theme = 'dark' | 'light'

/** Warna latar tiap tema. Samakan dengan --bg di src/styles/index.css. Warna objek 3D ada di src/config/studio.ts. */
export const PAGE_BACKGROUND: Record<Theme, string> = {
  dark: '#020817',
  light: '#f3f5f9',
}

export type NightBackground = 'moon' | 'stars'
/** Latar halaman. Ganti ke 'stars' untuk kembali ke titik-titik bintang. */
export const NIGHT_BACKGROUND: NightBackground = 'moon'
