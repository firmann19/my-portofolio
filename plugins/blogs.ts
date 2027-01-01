import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { normalizePath, runnerImport, type Plugin, type ViteDevServer } from 'vite'
import { blog, site } from '../src/data/site.ts'
import type { PageData } from '../src/types/page-data.ts'
import { articleUrl } from '../src/utils/article-url.ts'
import { readArticles, type Article } from './articles/articles.ts'
import { createImages, ORIGINALS, type Images } from './articles/images.ts'

/** Halaman yang dibuat plugin ini. Alamatnya sekaligus menjadi nama foldernya di hasil build. */
interface Page {
  url: string
  title: string
  description: string
  data: PageData
  /** Isi artikel yang sudah menjadi HTML. */
  body?: string
  image?: { url: string; width: number; height: number }
  article?: { date: string; topic: string }
}

type Render = (data: PageData, body: string) => string

const RENDERER = '/src/pages/render.tsx'
/** Dari public/, untuk halaman yang tidak punya gambar sendiri. */
const SHARE = { url: '/share.jpg', width: 1200, height: 630 }
const MISSING: Page = {
  url: '/404.html',
  title: 'Page not found',
  description: 'This page does not exist.',
  data: { kind: 'missing' },
}

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

async function listPages(articles: Article[], images: Images): Promise<Page[]> {
  // Gambar untuk dibagikan harus beralamat lengkap, jadi hanya dibuat kalau alamat situsnya sudah diisi.
  const shares = await Promise.all(articles.map(({ cover }) => (cover && site.url ? images.addShare(cover) : undefined)))
  const infos = articles.map(({ info }) => info)
  return [
    { url: '/blogs/', title: blog.title, description: blog.intro, data: { kind: 'list', articles: infos } },
    {
      url: '/support/',
      title: 'Support',
      description: 'Support the articles on this site with a small transfer.',
      data: { kind: 'support' },
    },
    ...articles.map(({ info, headings, html }, index): Page => {
      // Setelah artikel tertua, kembali ke yang terbaru.
      const next = infos.length > 1 ? infos[(index + 1) % infos.length] : undefined
      return {
        url: articleUrl(info),
        title: info.title,
        description: info.summary,
        data: { kind: 'article', article: info, headings, ...(next && { next }) },
        body: html,
        image: shares[index],
        article: { date: info.date, topic: info.topic },
      }
    }),
  ]
}

const meta = (attribute: 'name' | 'property', key: string, value: string) =>
  value && `<meta ${attribute}="${key}" content="${escape(value)}" />`

/** Nama pemilik situs: bagian depan judul di index.html. */
const readOwner = (html: string) => /<title>([^<|]*)/.exec(html)?.[1].trim() ?? ''

/** Keterangan untuk mesin pencari dan pratinjau saat tautannya dibagikan. */
function describe(page: Pick<Page, 'url' | 'title' | 'description' | 'image' | 'article'>, owner: string, found = true) {
  const address = site.url.replace(/\/+$/, '')
  const canonical = address && found ? address + page.url : ''
  // Alamat gambarnya harus lengkap, jadi hanya ditulis kalau alamat situsnya sudah diisi.
  const image = canonical ? (page.image ?? SHARE) : undefined
  return [
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:type', page.article ? 'article' : 'website'),
    meta('property', 'og:site_name', owner),
    meta('property', 'og:url', canonical),
    ...(image
      ? [
          meta('property', 'og:image', address + image.url),
          meta('property', 'og:image:width', String(image.width)),
          meta('property', 'og:image:height', String(image.height)),
        ]
      : []),
    meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary'),
    page.article ? meta('property', 'article:published_time', page.article.date) : '',
    page.article ? meta('property', 'article:section', page.article.topic) : '',
    canonical && `<link rel="canonical" href="${escape(canonical)}" />`,
  ].filter(Boolean)
}

/** Menyisipkan halaman ke kerangka index.html, jadi ikon, tema, dan pengaturan lain di sana ikut terpakai. */
function fillTemplate(template: string, page: Page, render: Render, styles: string[]) {
  const swap = (html: string, part: RegExp, next: string) => {
    if (!part.test(html)) throw new Error(`index.html: bagian ${part} tidak ditemukan, padahal dipakai halaman blog.`)
    return html.replace(part, () => next)
  }
  const owner = readOwner(template)
  const head = [
    `<title>${escape(`${page.title} | `)}${owner}</title>`,
    ...describe(page, owner, page.data.kind !== 'missing'),
    page.data.kind === 'missing' ? '<meta name="robots" content="noindex" />' : '',
    ...styles.map((href) => `<link rel="stylesheet" href="${href}" />`),
  ]

  let html = swap(template, /<title>[^<]*<\/title>/, head.filter(Boolean).join('\n    '))
  html = swap(html, /<meta name="description"[^>]*>/, meta('name', 'description', page.description))
  html = swap(
    html,
    /<div id="root"><\/div>/,
    `<div id="root">${render(page.data, page.body ?? '')}</div>\n    ` +
      `<script id="page-data" type="application/json">${JSON.stringify(page.data).replaceAll('<', '\\u003c')}</script>`,
  )
  return swap(html, /\/src\/main\.tsx/, '/src/pages/main.tsx')
}

/** Untuk membuat HTML-nya, isi file CSS tidak dibutuhkan. */
const skipCss: Plugin = {
  name: 'blogs-skip-css',
  enforce: 'pre',
  resolveId: (id) => (id.endsWith('.css') ? '\0no-css' : undefined),
  load: (id) => (id === '\0no-css' ? '' : undefined),
}

/**
 * Membuat halaman blog dari file Markdown: /blogs/, satu halaman per artikel, /support/, dan 404.html. Semuanya HTML
 * jadi, tanpa adegan 3D. Saat pengembangan, alamat yang sama dilayani langsung dan draf ikut tampil.
 */
export function blogs({ folder = 'content/blogs' } = {}): Plugin {
  let root = ''
  /** Hanya terisi saat build: path file HTML ke isinya. */
  const files = new Map<string, string>()
  let images: Images

  const findPages = async (drafts: boolean, warn: (message: string) => void) =>
    listPages(await readArticles(resolve(root, folder), { images, drafts, warn }), images)
  const readTemplate = () => readFileSync(join(root, 'index.html'), 'utf8')

  const serve = (server: ViteDevServer) => {
    const sources = [folder, ORIGINALS].map((path) => normalizePath(resolve(root, path)))
    server.watcher.add(sources)
    server.watcher.on('all', (_event, file) => {
      if (sources.some((path) => normalizePath(file).startsWith(`${path}/`))) server.ws.send({ type: 'full-reload' })
    })
    // Setiap peringatan cukup sekali, bukan di setiap kunjungan.
    const warn = (message: string) => server.config.logger.warnOnce(message)

    server.middlewares.use(async (request, response, next) => {
      const path = (request.url ?? '').split('?')[0]
      if (!path.startsWith('/images/')) return next()
      try {
        // Setelah server dimulai ulang, daftarnya kosong sampai ada halaman yang dibuka.
        if (!images.outputs.has(path)) await findPages(true, warn)
        const image = await images.outputs.get(path)?.()
        if (!image) return next()
        response.writeHead(200, { 'Content-Type': path.endsWith('.jpg') ? 'image/jpeg' : 'image/webp' }).end(image)
      } catch (error) {
        next(error)
      }
    })

    server.middlewares.use(async (request, response, next) => {
      const [path, query] = (request.originalUrl ?? '').split('?')
      // Gambar di public/support/ dan sejenisnya tetap dilayani Vite.
      if (!/^\/(blogs(\/[^/.]+)?|support)\/?$/.test(path)) return next()
      if (!path.endsWith('/')) {
        response.writeHead(302, { Location: `${path}/${query ? `?${query}` : ''}` }).end()
        return
      }
      try {
        const found = (await findPages(true, warn)).find(({ url }) => url === path)
        const { render } = (await server.ssrLoadModule(RENDERER)) as { render: Render }
        // Tanpa ini, halaman tampil sekejap tanpa gaya sampai skripnya jalan.
        const html = fillTemplate(readTemplate(), found ?? MISSING, render, [
          '/src/styles/index.css',
          '/src/components/background/night-sky.css',
          '/src/components/layout/header/header.css',
          '/src/styles/pages.css',
        ])
        response.writeHead(found ? 200 : 404, { 'Content-Type': 'text/html' })
        response.end(await server.transformIndexHtml(path, html))
      } catch (error) {
        next(error)
      }
    })
  }

  return {
    name: 'blogs',

    async config(config, { command, isPreview }) {
      root = resolve(config.root ?? '.')
      images = createImages(root, resolve(root, 'public'))
      if (command !== 'build' || isPreview) return

      const { module } = await runnerImport<{ render: Render }>(join(root, RENDERER), {
        root,
        mode: config.mode,
        configFile: false,
        logLevel: 'warn',
        plugins: [skipCss],
        // Singkatan @/ dari vite.config.ts.
        resolve: { alias: config.resolve?.alias },
      })
      const template = readTemplate()
      const pages = await findPages(false, (message) => console.warn(message))
      for (const page of [...pages, MISSING]) {
        const file = page.url.endsWith('/') ? `${page.url}index.html` : page.url
        files.set(normalizePath(join(root, file)), fillTemplate(template, page, module.render, []))
      }
      return { build: { rolldownOptions: { input: [join(root, 'index.html'), ...files.keys()] } } }
    },

    resolveId(id) {
      const path = normalizePath(id)
      return files.has(path) ? path : undefined
    },

    load: (id) => files.get(normalizePath(id)),

    /** Halaman blog sudah mendapat keterangannya di fillTemplate, jadi di sini hanya halaman utama. */
    transformIndexHtml(html, { path }) {
      if (path !== '/index.html') return
      const title = /<title>([^<]*)/.exec(html)?.[1].trim() ?? ''
      const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? ''
      const head = describe({ url: '/', title, description }, readOwner(html))
      return html.replace('</title>', () => `</title>\n    ${head.join('\n    ')}`)
    },

    /** Hanya gambar yang dipakai artikel terbit. Satu per satu, supaya foto besar tidak menghabiskan memori. */
    async generateBundle() {
      for (const [url, make] of images.outputs) {
        this.emitFile({ type: 'asset', fileName: url.slice(1), source: await make() })
      }
    },

    configureServer: serve,
  }
}
