import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CORE_SCHEMA, load } from 'js-yaml'
import type { ArticleHeading, ArticleInfo, Picture } from '../../src/types/page-data.ts'
import type { Images } from './images.ts'
import { createMarkdown, isFileName } from './markdown.ts'

export interface Article {
  info: ArticleInfo
  headings: ArticleHeading[]
  html: string
  /** Gambar utama seperti yang tertulis di artikel. */
  cover?: string
}

interface Options {
  images: Images
  /** Draf ikut dibaca. Hanya saat pengembangan. */
  drafts: boolean
  /** Untuk hal yang perlu diketahui penulis, tapi tidak perlu menghentikan build. */
  warn: (message: string) => void
}

const WORDS_PER_MINUTE = 200
const REQUIRED = { title: 'Judul', summary: 'Ringkasan', date: 'Tanggal terbit', topic: 'Topik' }
const KNOWN = new Set([...Object.keys(REQUIRED), 'cover', 'coverAlt', 'draft'])

/**
 * Semua artikel di satu folder, yang terbaru di atas. Kesalahan di artikel yang terbit menghentikan build, jadi situs
 * lama tetap tampil. Draf yang bermasalah hanya dilewati.
 */
export async function readArticles(folder: string, options: Options): Promise<Article[]> {
  if (!existsSync(folder)) return []
  const articles: Article[] = []
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.md'))) {
    const source = readFileSync(join(folder, file), 'utf8')
    const { draft, problem, doubt, fields, body } = split(source)
    if (doubt) options.warn(`Artikel ${file}: ${doubt}`)
    if (draft && !options.drafts) continue
    try {
      if (problem) throw new Error(problem)
      articles.push(await readArticle(file, fields, body, draft, options))
    } catch (error) {
      const message = `Artikel ${file}: ${error instanceof Error ? error.message : String(error)}`
      if (!draft) throw new Error(message, { cause: error })
      options.warn(`${message} Draf ini tidak ditampilkan.`)
    }
  }
  return articles.sort((a, b) => b.info.date.localeCompare(a.info.date) || a.info.title.localeCompare(b.info.title))
}

interface Parts {
  draft: boolean
  problem?: string
  doubt?: string
  fields: Record<string, unknown>
  body: string
}

/** Memisahkan keterangan di awal file dari isinya, dan menentukan apakah artikelnya draf walaupun penulisannya salah. */
function split(source: string): Parts {
  const parts = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(source)
  if (!parts) {
    const problem = 'bagian keterangan di antara dua baris "---" di awal file tidak ditemukan.'
    return { draft: /^draft:\s*["']?true\b/m.test(source), problem, fields: {}, body: '' }
  }
  try {
    // Skema yang sama dengan Pages CMS: tanggal tetap berupa teks.
    const loaded = load(parts[1], { schema: CORE_SCHEMA }) ?? {}
    if (typeof loaded !== 'object' || Array.isArray(loaded)) throw new Error('harus berbentuk "nama: isi"')
    const fields = loaded as Record<string, unknown>
    const draft = String(fields.draft ?? '').trim().toLowerCase()
    return {
      // Isi yang tidak dikenal dianggap draf: lebih baik belum terbit daripada terbit sebelum waktunya.
      draft: !['', 'false'].includes(draft),
      ...(!['', 'true', 'false'].includes(draft) && {
        doubt: '"draft" hanya bisa diisi true atau false, jadi artikel ini dianggap draf.',
      }),
      fields,
      body: parts[2],
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : String(error)
    const problem = `bagian keterangan di awal file tidak bisa dibaca (${reason}). Isi yang memuat ": " atau "#" harus diapit tanda kutip.`
    return { draft: /^draft:\s*["']?true\b/m.test(parts[1]), problem, fields: {}, body: '' }
  }
}

async function readArticle(
  file: string,
  fields: Record<string, unknown>,
  body: string,
  draft: boolean,
  { images, warn }: Options,
): Promise<Article> {
  const fail = (problem: string): never => {
    throw new Error(problem)
  }
  const note = (message: string) => warn(`Artikel ${file}: ${message}`)

  const slug = file.slice(0, -'.md'.length)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    fail('nama file hanya boleh berisi huruf kecil, angka, dan tanda hubung, karena menjadi alamat halamannya.')
  }

  for (const name of Object.keys(fields)) if (!KNOWN.has(name)) note(`"${name}" tidak dikenal dan diabaikan.`)
  const text = (name: string) => {
    const value = fields[name] ?? ''
    if (typeof value === 'object') return fail(`"${name}" harus berupa teks.`)
    return String(value).replace(/\s+/g, ' ').trim()
  }
  for (const [name, label] of Object.entries(REQUIRED)) if (!text(name)) fail(`${label} ("${name}") belum diisi.`)

  // Jam di belakang tanggal tidak dipakai.
  const date = text('date').replace(/^(\d{4}-\d{2}-\d{2})[T ].*$/, '$1')
  const time = Date.parse(`${date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(time) || !new Date(time).toISOString().startsWith(date)) {
    fail(`tanggal "${date}" harus berbentuk tahun-bulan-hari, misalnya 2027-01-31.`)
  }

  const { parse, render } = createMarkdown()
  const parsed = parse(body)
  if (!parsed.filled) fail('isinya masih kosong.')
  const pictures = new Map<string, Picture>()
  for (const { src, alt } of parsed.images) {
    pictures.set(src, await images.add(src, 'body'))
    if (!alt) note(`gambar "${src}" belum punya teks pengganti (alt), yang dibacakan untuk pengunjung tunanetra.`)
  }

  // Nama file boleh memuat spasi ganda, jadi tidak dirapikan seperti teks lain.
  const cover = text('cover') && String(fields.cover).trim()
  const coverAlt = isFileName(text('coverAlt')) ? '' : text('coverAlt')
  if (cover && !coverAlt) note('isi gambar utama ("coverAlt") belum diisi.')
  const { html, headings } = render(parsed, pictures, Boolean(cover))
  const words = body.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0
  return {
    headings,
    html,
    ...(cover && { cover }),
    info: {
      slug,
      title: text('title'),
      summary: text('summary'),
      date,
      topic: text('topic'),
      minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
      ...(cover && { cover: { ...(await images.add(cover, 'cover')), alt: coverAlt } }),
      ...(draft && { draft: true }),
    },
  }
}
