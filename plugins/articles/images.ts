import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import sharp, { type OutputInfo } from 'sharp'
import type { Picture } from '../../src/types/page-data.ts'

/** Foto asli dari Pages CMS. Sengaja di luar public/, jadi tidak pernah ikut terbit. */
export const ORIGINALS = 'content/images'

/** Lebar yang dibuat. 1280 cukup untuk kolom artikel 640px di layar retina. */
const WIDTHS = [400, 800, 1280]
const COVER_RATIO = 16 / 9
const SHARE = { width: 1200, height: 630 }
const FORMATS = new Set<string>(['jpeg', 'png', 'webp'])

interface Original {
  modified: number
  hash: string
  width: number
  height: number
  format: string
  moving: boolean
}

interface Found {
  file: string
  /** Alamatnya kalau dilayani apa adanya dari public/. */
  url?: string
}

/**
 * Mengubah gambar yang dipakai artikel menjadi WebP dalam beberapa lebar. Data di dalam foto, termasuk lokasi GPS, tidak
 * ikut, dan foto yang miring karena cara HP dipegang ditegakkan. `outputs` berisi alamat hasilnya beserta pembuatnya;
 * gambarnya sendiri baru dibuat saat diminta.
 */
export function createImages(root: string, publicFolder: string) {
  const originals = new Map<string, Original>()
  const outputs = new Map<string, () => Promise<Buffer>>()

  const inspect = async (file: string, src: string) => {
    const modified = statSync(file).mtimeMs
    const known = originals.get(file)
    if (known?.modified === modified) return known
    const bytes = readFileSync(file)
    const { format, pages = 1, autoOrient } = await sharp(bytes)
      .metadata()
      .catch(() => {
        throw new Error(`gambar "${src}" tidak bisa dibuka. Simpan ulang sebagai JPG atau PNG, lalu unggah lagi.`)
      })
    const original = {
      modified,
      hash: createHash('sha256').update(bytes).digest('hex').slice(0, 8),
      width: autoOrient.width,
      height: autoOrient.height,
      format,
      moving: pages > 1,
    }
    originals.set(file, original)
    return original
  }

  /** Mendaftarkan satu hasil dan mengembalikan alamatnya. Yang sudah dibuat disimpan, jadi dev tidak membuatnya lagi. */
  const output = (file: string, hash: string, ending: string, make: () => Promise<Buffer>) => {
    const name = file
      .replace(/^.*[\\/]|\.[^.]*$/g, '')
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const url = `/images/${name.slice(0, 60) || 'gambar'}-${hash}-${ending}`
    if (!outputs.has(url)) {
      let made: Promise<Buffer> | undefined
      outputs.set(url, () => (made ??= make()))
    }
    return url
  }

  /** Gambar untuk isi artikel utuh, gambar utama dipotong 16:9. */
  const add = async (src: string, use: 'body' | 'cover'): Promise<Picture> => {
    const { file, url } = find(src, root, publicFolder)
    // SVG dan gambar bergerak di public/ dilayani apa adanya.
    if (url && /\.(svg|gif|avif)$/i.test(file)) return { src: url }
    const { hash, width, height, format, moving } = await inspect(file, src)
    if (moving) throw new Error(`gambar "${src}" bergerak. Pakai gambar diam berformat JPG, PNG, atau WebP.`)
    if (!FORMATS.has(format)) throw new Error(`gambar "${src}" harus berformat JPG, PNG, atau WebP.`)

    const cover = use === 'cover'
    const fullWidth = cover ? Math.round(Math.min(width, height * COVER_RATIO)) : width
    const largest = Math.min(fullWidth, WIDTHS.at(-1)!)
    const heightOf = (at: number) => Math.max(1, Math.round(cover ? at / COVER_RATIO : (at * height) / width))
    // Dipotong sekali saja, supaya semua lebarnya menampilkan bagian yang sama.
    let cropped: Promise<{ data: Buffer; info: OutputInfo }> | undefined
    const crop = () =>
      (cropped ??= sharp(file)
        .autoOrient()
        .resize({ width: largest, height: heightOf(largest), position: sharp.strategy.attention })
        .png({ compressionLevel: 1 })
        .toBuffer({ resolveWithObject: true }))

    // Lebar yang hampir sama dengan yang terbesar tidak ada gunanya.
    const sizes = [...WIDTHS.filter((at) => at < largest * 0.9), largest].map((at) => ({
      at,
      url: output(file, hash, `${cover ? 'cover-' : ''}${at}.webp`, async () =>
        sharp(cover ? (await crop()).data : file)
          .autoOrient()
          .resize({ width: at, height: heightOf(at), fit: 'fill' })
          .webp({ quality: 80, smartSubsample: true })
          .toBuffer(),
      ),
    }))
    return {
      src: sizes.at(-1)!.url,
      ...(sizes.length > 1 && { srcSet: sizes.map((size) => `${size.url} ${size.at}w`).join(', ') }),
      width: largest,
      height: heightOf(largest),
    }
  }

  /** Versi JPEG untuk pratinjau saat tautannya dibagikan. WebP belum didukung semua aplikasi pesan. */
  const addShare = async (src: string) => {
    const { file, url } = find(src, root, publicFolder)
    if (url && /\.(svg|gif|avif)$/i.test(file)) return undefined
    const { hash, width, height } = await inspect(file, src)
    const scale = Math.min(1, width / SHARE.width, height / SHARE.height)
    const size = { width: Math.round(SHARE.width * scale), height: Math.round(SHARE.height * scale) }
    const make = () =>
      sharp(file)
        .autoOrient()
        .resize({ ...size, position: sharp.strategy.attention })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer()
    return { url: output(file, hash, 'share.jpg', make), ...size }
  }

  return { add, addShare, outputs }
}

export type Images = ReturnType<typeof createImages>

/** Mencari file dari alamat yang tertulis di artikel: /images/… dari Pages CMS, selain itu dari public/. */
function find(src: string, root: string, publicFolder: string): Found {
  const shown = src.length > 80 ? `${src.slice(0, 80)}…` : src
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(src)) {
    throw new Error(`gambar "${shown}" bukan gambar yang diunggah. Simpan dulu gambarnya, lalu unggah lewat Pages CMS.`)
  }
  let decoded = src
  try {
    decoded = decodeURIComponent(src)
  } catch {
    // Ada "%" di nama filenya sendiri.
  }
  for (const path of new Set([src, decoded])) {
    const parts = path.replaceAll('\\', '/').split('/').filter((part) => part && part !== '.')
    if (parts.includes('..')) break
    const upload = parts.join('/').replace(/^(content\/)?images\//, '')
    const original = upload !== parts.join('/') && walk(join(root, ORIGINALS), upload.split('/'))
    if (original) return { file: join(root, ORIGINALS, ...original) }
    const open = walk(publicFolder, parts)
    if (open) return { file: join(publicFolder, ...open), url: `/${open.map(encodeURIComponent).join('/')}` }
  }
  throw new Error(`gambar "${shown}" tidak ditemukan di ${ORIGINALS}/ maupun public/.`)
}

/**
 * Nama file dicocokkan sendiri, karena Windows tidak membedakan huruf besar dan kecil sedangkan server hosting
 * membedakannya. Tanpa ini, artikel yang benar di komputer sendiri bisa gagal di sana.
 */
function walk(folder: string, parts: string[]) {
  const found: string[] = []
  for (const part of parts) {
    const names = statSync(join(folder, ...found), { throwIfNoEntry: false })?.isDirectory()
      ? readdirSync(join(folder, ...found))
      : []
    const wanted = part.normalize('NFC')
    const name =
      names.find((entry) => entry.normalize('NFC') === wanted) ??
      names.find((entry) => entry.normalize('NFC').toLowerCase() === wanted.toLowerCase())
    if (!name) return undefined
    found.push(name)
  }
  return found.length > 0 && statSync(join(folder, ...found)).isFile() ? found : undefined
}
