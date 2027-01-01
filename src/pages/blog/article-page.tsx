import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { SupportSection } from '@/components/support/support-section'
import type { ArticleHeading, ArticleInfo } from '@/types/page-data'
import { articleUrl } from '@/utils/article-url'
import { copyText } from '@/utils/copy-text'
import { ArticleMeta } from './article-meta'
import { trackReading } from './reading-progress'

interface ArticlePageProps {
  article: ArticleInfo
  headings: ArticleHeading[]
  next?: ArticleInfo
  body: string
}

/** Di bawah jumlah ini daftar isi tidak membantu. */
const CONTENTS_FROM = 3

export function ArticlePage({ article, headings, next, body }: ArticlePageProps) {
  const page = useRef<HTMLElement>(null)
  const [reading, setReading] = useState('')

  useLayoutEffect(() => {
    if (page.current) return trackReading(page.current, setReading)
  }, [])

  return (
    <>
      <article ref={page} className="relative pt-6 pb-12 md:pl-(--rail)">
        {/* Kemajuan membaca: garis komit di samping teks, atau garis tipis di bawah header di HP. */}
        <span aria-hidden="true" className="absolute top-26 bottom-0 left-(--track-x) hidden w-0.5 -translate-x-1/2 bg-line md:block">
          <span data-part="track" className="absolute inset-0 origin-top [transform:scaleY(0)] bg-accent" />
        </span>
        <span aria-hidden="true" className="fixed inset-x-0 top-16 z-20 h-0.5 md:hidden">
          <span data-part="bar" className="absolute inset-0 origin-left [transform:scaleX(0)] bg-accent" />
        </span>

        <div className="xl:grid xl:grid-cols-[minmax(0,40rem)_minmax(0,17rem)] xl:justify-between xl:gap-x-16">
          <div className="max-w-160">
            <a
              href="/blogs/"
              className="group/back -ml-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 font-medium text-muted transition-colors hover:text-fg motion-reduce:transition-none"
            >
              <Arrow className="rotate-180 transition-transform duration-200 group-hover/back:-translate-x-1 motion-reduce:transition-none" />
              All blogs
            </a>
            <h1 className="relative mt-3 text-4xl leading-[1.12] font-bold tracking-tight text-balance md:text-5xl md:leading-[1.1]">
              <span aria-hidden="true" data-part="start" className="article-node" />
              {article.title}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-pretty text-muted md:text-xl md:leading-relaxed">{article.summary}</p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 border-b border-line pb-2">
              <ArticleMeta article={article} />
              <a
                href="#support"
                className="inline-flex min-h-11 items-center rounded-lg text-[0.9375rem] font-medium underline decoration-accent decoration-2 underline-offset-4 hover:decoration-4"
              >
                Support
              </a>
            </div>
            {article.cover && (
              <img
                {...article.cover}
                // Sama dengan lebar kolom teksnya.
                sizes="(min-width: 44rem) 40rem, calc(100vw - 2.5rem)"
                fetchPriority="high"
                className="mt-8 aspect-16/9 w-full rounded-xl border border-line object-cover object-top"
              />
            )}
            <ArticleBody html={body} />
          </div>
          {headings.length >= CONTENTS_FROM && (
            <nav aria-label="On this page" className="hidden xl:block">
              <div className="sticky top-28 mt-16">
                <p className="font-bold">On this page</p>
                <ul className="mt-2 border-l border-line">
                  {headings.map(({ id, text }) => (
                    <li key={id}>
                      <a
                        href={`#${id}`}
                        aria-current={reading === id ? 'location' : undefined}
                        className="group/part relative block py-1.5 pl-4 leading-snug text-pretty text-muted transition-colors hover:text-fg aria-[current=location]:text-fg motion-reduce:transition-none"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1 -left-px w-0.5 origin-center scale-y-0 bg-accent transition-transform duration-300 ease-out group-aria-[current=location]/part:scale-y-100 motion-reduce:transition-none"
                        />
                        {text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>
          )}
        </div>
      </article>

      <div className="relative">
        <span aria-hidden="true" className="absolute inset-y-0 left-(--track-x) w-0.5 -translate-x-1/2 bg-line" />
        {next && <NextArticle article={next} />}
        <SupportSection
          source={article.title}
          title="Did this article help you?"
          intro="If it did, you can send a small amount to support the next one. It is always optional."
        />
      </div>
    </>
  )
}

/** HTML-nya sudah ada di halaman sejak dimuat. React hanya menjaganya, tombol salin di dalamnya ditangani di sini. */
function ArticleBody({ html }: { html: string }) {
  const [status, setStatus] = useState('')
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const click = async ({ target }: MouseEvent<HTMLDivElement>) => {
    const button = target instanceof Element ? target.closest('[data-copy-code]') : null
    const code = button?.closest('figure')?.querySelector('code')
    if (!button || !code) return
    const copied = await copyText(code.textContent ?? '')
    if (!copied) window.getSelection()?.selectAllChildren(code)
    button.textContent = copied ? 'Copied' : 'Selected'
    setStatus(copied ? 'Code copied' : 'Copying is blocked here. The code is selected.')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      button.textContent = 'Copy'
      setStatus('')
    }, 2400)
  }

  return (
    <>
      <div data-part="body" className="article-body mt-8" onClick={click} dangerouslySetInnerHTML={{ __html: html }} />
      <span aria-live="polite" className="sr-only">
        {status}
      </span>
    </>
  )
}

function NextArticle({ article }: { article: ArticleInfo }) {
  return (
    <section aria-label="Next article" className="group/next relative pl-(--rail)">
      <span
        aria-hidden="true"
        className="absolute top-11 left-(--track-x) size-4 -translate-1/2 rounded-full border-2 border-muted bg-bg md:size-5"
      >
        <span className="absolute -inset-0.5 scale-0 rounded-full bg-accent transition-transform duration-300 ease-out group-focus-within/next:scale-100 group-hover/next:scale-100 motion-reduce:transition-none" />
      </span>
      <a
        href={articleUrl(article)}
        className="flex max-w-160 items-center justify-between gap-5 rounded-2xl border border-line bg-card p-5 transition-colors hover:border-accent motion-reduce:transition-none md:p-6"
      >
        <span>
          <span className="block text-muted">Next article</span>
          <span className="mt-0.5 block text-xl leading-snug font-bold tracking-tight text-balance md:text-2xl">{article.title}</span>
        </span>
        <Arrow className="text-accent transition-transform duration-200 group-hover/next:translate-x-1 motion-reduce:transition-none" />
      </a>
    </section>
  )
}

function Arrow({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={`size-5 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round] ${className}`}
    >
      <path d="M3 10h13M11 5l5 5-5 5" />
    </svg>
  )
}
