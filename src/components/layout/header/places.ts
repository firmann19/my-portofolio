import { SECTION_IDS, type SectionId } from '@/data/portfolio'

/** Tempat pengunjung berada: bagian di halaman utama, atau salah satu halaman lain. */
export type Place = SectionId | 'blogs' | 'support' | '404'

export const isHome = (place: Place) => SECTION_IDS.some((id) => id === place)

const PAGES: Partial<Record<Place, string>> = { blogs: '/blogs/', support: '/support/' }

/** Di halaman utama tautannya menggulir ke bagiannya; dari halaman lain ia membuka halaman utama dulu. */
export function hrefOf(target: Place, from: Place) {
  const page = PAGES[target]
  if (page) return page
  if (isHome(from)) return `#${target}`
  return target === 'hero' ? '/' : `/#${target}`
}

export const currentMark = (target: Place, place: Place) =>
  target !== place ? undefined : isHome(place) ? 'location' : 'page'

export interface PlaceLink {
  place: Place
  label: string
}

/** Selalu terlihat di header di layar lebar, jadi di sana tidak diulang di menu. */
export const SHORTCUTS: PlaceLink[] = [
  { place: 'experience', label: 'Experience' },
  { place: 'skills', label: 'Skills' },
  { place: 'projects', label: 'Projects' },
]
