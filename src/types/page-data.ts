/** Data yang ditulis plugins/blogs.ts ke tiap halaman, lalu dibaca lagi oleh main.tsx di browser. */

export interface Picture {
  src: string
  srcSet?: string
  /** Kosong untuk gambar yang dilayani apa adanya dari public/, misalnya SVG. */
  width?: number
  height?: number
}

export interface ArticleInfo {
  slug: string
  title: string
  summary: string
  /** Tanggal terbit, 'YYYY-MM-DD'. */
  date: string
  topic: string
  /** Perkiraan lama membaca, dalam menit. */
  minutes: number
  cover?: Picture & { alt: string }
  /** Hanya ada di npm run dev. Draf tidak pernah ikut ke hasil build. */
  draft?: boolean
}

export interface ArticleHeading {
  id: string
  text: string
}

export type PageData =
  | { kind: 'list'; articles: ArticleInfo[] }
  | { kind: 'article'; article: ArticleInfo; headings: ArticleHeading[]; next?: ArticleInfo }
  | { kind: 'support' }
  | { kind: 'missing' }
