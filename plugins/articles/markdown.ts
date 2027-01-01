import MarkdownIt from 'markdown-it'
import type { ArticleHeading, Picture } from '../../src/types/page-data.ts'

type Parser = InstanceType<typeof MarkdownIt>
type Token = ReturnType<Parser['parse']>[number]

export interface Parsed {
  tokens: Token[]
  images: { src: string; alt: string }[]
  /** Apakah ada isinya selain baris kosong. */
  filled: boolean
}

/** Sama dengan lebar kolom artikel di article-page.tsx. Di HP dikurangi tepi halaman. */
const BODY_SIZES = '(min-width: 44rem) 40rem, calc(100vw - 2.5rem)'

/** Gambar yang ditempel di Pages CMS mendapat nama filenya sebagai alt. Itu tidak berguna kalau dibacakan. */
export const isFileName = (text: string) => /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(text.trim())

/**
 * Markdown dari Pages CMS atau yang ditulis tangan. HTML di dalamnya tidak pernah dijalankan, dan tautan berbahaya
 * seperti javascript: tidak dibuat. Satu pembaca untuk satu artikel, karena id judulnya dihitung.
 */
export function createMarkdown() {
  // typographer mengubah tanda kutip lurus menjadi melengkung.
  const markdown = new MarkdownIt({ html: false, typographer: true })
  const { escapeHtml } = markdown.utils
  const headings: ArticleHeading[] = []
  const used = new Map<string, number>()
  let pictures = new Map<string, Picture>()
  /** Gambar yang tampil sebelum halaman digulir, jadi tidak ditunda. */
  let first: Token | undefined

  const plain = (tokens: Token[] | null) => markdown.renderer.renderInlineAsText(tokens ?? [], markdown.options, {})

  const createId = (text: string) => {
    const base =
      text
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '') || 'part'
    const count = used.get(base) ?? 0
    used.set(base, count + 1)
    // Awalan ini menjaga supaya judul di artikel tidak memakai id yang sama dengan bagian lain halaman.
    return `s-${base}${count ? `-${count + 1}` : ''}`
  }

  const { rules } = markdown.renderer
  // "# Judul" di dalam artikel turun satu tingkat, karena judul halamannya sudah h1.
  const level = (tag: string) => (tag === 'h1' ? 'h2' : tag)
  rules.heading_open = (tokens, index) => {
    const text = plain(tokens[index + 1].children).replace(/\s+/g, ' ')
    const id = createId(text)
    const tag = level(tokens[index].tag)
    if (tag === 'h2') headings.push({ id, text })
    return `<${tag} id="${escapeHtml(id)}">`
  }
  rules.heading_close = (tokens, index) => `</${level(tokens[index].tag)}>\n`

  rules.fence = (tokens, index) => {
    const language = tokens[index].info.trim().split(/\s+/)[0]
    return (
      `<figure class="article-code"><figcaption><span>${escapeHtml(language || 'text')}</span>` +
      '<button type="button" data-copy-code>Copy</button></figcaption>' +
      `<pre tabindex="0"><code>${escapeHtml(tokens[index].content)}</code></pre></figure>\n`
    )
  }

  rules.table_open = () => '<div class="article-table" tabindex="0"><table>\n'
  rules.table_close = () => '</table></div>\n'

  // Pages CMS menulis garis bawah sebagai ++teks++. "C++" tidak ikut, karena didahului huruf.
  markdown.inline.ruler.before('emphasis', 'underline', (state, silent) => {
    const { src, pos, posMax } = state
    if (!src.startsWith('++', pos) || /[\p{L}\p{N}+]/u.test(src[pos - 1] ?? '') || /[\s+]/.test(src[pos + 2] ?? ' ')) return false
    let end = src.indexOf('++', pos + 3)
    while (end !== -1 && /\s/.test(src[end - 1])) end = src.indexOf('++', end + 1)
    if (end === -1 || end + 2 > posMax) return false
    if (!silent) {
      state.pos = pos + 2
      state.posMax = end
      state.push('underline_open', 'u', 1)
      state.md.inline.tokenize(state)
      state.push('underline_close', 'u', -1)
    }
    state.pos = end + 2
    state.posMax = posMax
    return true
  })

  // Baris baru di dalam sel tabel ditulis Pages CMS sebagai <br>. Sisa HTML dari teks yang ditempel dibuang tandanya,
  // teksnya tetap. HTML lain tampil sebagai teks biasa.
  markdown.inline.ruler.before('autolink', 'leftover_html', (state, silent) => {
    if (state.src[state.pos] !== '<') return false
    const found = /^<(?:(br)\s*\/?|!--[\s\S]*?--|\/?(?:u|b|i|p|div|span|font|center|small|sub|sup|mark)(?:\s[^<>]*)?)>/i.exec(
      state.src.slice(state.pos, state.posMax),
    )
    if (!found) return false
    if (found[1] && !silent) state.push('hardbreak', 'br', 0)
    state.pos += found[0].length
    return true
  })

  /** Paragraf yang hanya berisi satu gambar, boleh bertautan. */
  const isFigure = (token: Token | undefined) => {
    const inner = token?.children?.filter(({ type }) => type !== 'link_open' && type !== 'link_close') ?? []
    return inner.length === 1 && inner[0].type === 'image'
  }
  const isCaption = (children: Token[]) =>
    children.length > 2 &&
    children[0].type === 'em_open' &&
    children.findIndex(({ type, level }) => type === 'em_close' && level === children[0].level) === children.length - 1

  markdown.core.ruler.push('figures', ({ tokens }) => {
    for (let index = 0; index < tokens.length; index++) {
      if (tokens[index].type !== 'paragraph_open' || tokens[index].hidden) continue
      const inline = tokens[index + 1]
      // Yang tersisa dari komentar HTML.
      if (inline.children!.every(({ type, content }) => type === 'text' && !content.trim())) {
        tokens.splice(index--, 3)
        continue
      }
      if (!isFigure(inline)) continue
      tokens[index].meta = { figure: true }
      // Editor Pages CMS tidak punya isian keterangan, jadi paragraf miring tepat di bawah gambar dipakai untuk itu.
      const [open, caption] = tokens.slice(index + 3, index + 5)
      const captioned =
        open?.type === 'paragraph_open' && !open.hidden && open.level === tokens[index].level && isCaption(caption.children ?? [])
      tokens[index + 2].meta = { figure: true, ...(captioned && { caption: caption.children!.slice(1, -1) }) }
      if (captioned) tokens.splice(index + 3, 3)
    }
  })

  rules.paragraph_open = (tokens, index) => (tokens[index].hidden ? '' : tokens[index].meta?.figure ? '<figure>' : '<p>')
  rules.paragraph_close = (tokens, index, options, env, self) => {
    const { hidden, meta } = tokens[index]
    if (hidden) return ''
    if (!meta?.figure) return '</p>\n'
    const title = tokens[index - 1].children?.find(({ type }) => type === 'image')?.attrGet('title')
    const caption = meta.caption ? self.renderInline(meta.caption as Token[], options, env) : escapeHtml(String(title ?? ''))
    return `${caption && `<figcaption>${caption}</figcaption>`}</figure>\n`
  }

  const altOf = (token: Token) => {
    const alt = plain(token.children).trim()
    return isFileName(alt) ? '' : alt
  }
  rules.image = (tokens, index) => {
    const token = tokens[index]
    const { src, srcSet, width, height } = pictures.get(String(token.attrGet('src')))!
    const attributes = {
      src,
      ...(srcSet && { srcset: srcSet, sizes: BODY_SIZES }),
      ...(width && height && { width, height, style: `--width:${width}px;--ratio:${(width / height).toFixed(4)}` }),
      alt: altOf(token),
      ...(token !== first && { loading: 'lazy' }),
      decoding: 'async',
    }
    return `<img ${Object.entries(attributes).map(([name, value]) => `${name}="${escapeHtml(String(value))}"`).join(' ')}>`
  }

  return {
    parse(source: string): Parsed {
      const tokens = markdown.parse(source, {})
      const images = tokens
        .flatMap(({ children }) => children ?? [])
        .filter(({ type }) => type === 'image')
        .map((token) => ({ src: String(token.attrGet('src')), alt: altOf(token) }))
      return { tokens, images, filled: tokens.length > 0 }
    },

    render({ tokens }: Parsed, prepared: Map<string, Picture>, hasCover: boolean) {
      pictures = prepared
      first = hasCover ? undefined : tokens[1]?.children?.find(({ type }) => type === 'image')
      return { html: markdown.renderer.render(tokens, markdown.options, {}), headings }
    },
  }
}
