import { useState } from 'react'
import { ButtonLink } from '@/components/ui/button-link'
import { Choices } from '@/components/ui/form-field'
import { blog } from '@/data/site'
import type { ArticleInfo } from '@/types/page-data'
import { articleUrl } from '@/utils/article-url'
import { ArticleMeta } from './article-meta'

/** Di bawah jumlah ini daftarnya cukup pendek untuk dibaca sekilas, jadi pilihan topik tidak ditampilkan. */
const FILTER_FROM = 8
const ALL = 'All'

/** Daftar artikel sebagai riwayat commit, yang terbaru di atas. */
export function BlogList({ articles }: { articles: ArticleInfo[] }) {
  const [topic, setTopic] = useState(ALL)
  const topics = [...new Set(articles.map((article) => article.topic))].sort()
  const filtered = articles.length >= FILTER_FROM && topics.length > 1
  const shown = articles.filter((article) => topic === ALL || article.topic === topic)

  return (
    <div className="flex grow flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-16">
      <section className="flex grow flex-col">
        <div className="relative max-lg:min-h-52 pt-10 pb-8 max-lg:pr-36 md:pt-14">
          <h1 className="text-5xl leading-none font-bold tracking-tight md:text-6xl">{blog.title}</h1>
          <p className="mt-4 max-w-[38ch] text-lg text-pretty text-muted md:text-xl">{blog.intro}</p>
          <img
            src="/blog/astronaut-reading.webp"
            alt=""
            width={409}
            height={900}
            className="astronaut-drift absolute top-5 right-0 h-50 w-auto lg:hidden"
          />
        </div>

        {filtered && (
          <div className="pb-6 pl-(--rail)">
            <Choices name="topic" label="Topic" required options={[ALL, ...topics]} value={topic} onChange={setTopic} />
          </div>
        )}

        {articles.length === 0 ? (
          <Empty />
        ) : (
          <ol className="relative grow pb-12">
            <TrackLine />
            {shown.map((article, index) => (
              <ArticleRow key={article.slug} article={article} lazy={index > 1} />
            ))}
          </ol>
        )}
      </section>
      <div className="hidden lg:block">
        <img
          src="/blog/astronaut-reading.webp"
          alt=""
          width={409}
          height={900}
          className="astronaut-drift sticky top-28 mt-12 mr-[2vw] h-[min(68svh,34rem)] w-auto"
        />
      </div>
    </div>
  )
}

/** Garis komit dari titik pertama sampai ke footer. */
const TrackLine = () => (
  <span aria-hidden="true" className="absolute top-9 bottom-0 left-(--track-x) w-0.5 -translate-x-1/2 bg-line" />
)

function ArticleRow({ article, lazy }: { article: ArticleInfo; lazy: boolean }) {
  const { cover } = article
  return (
    <li className="group/row relative max-w-176 pl-(--rail)">
      <span
        aria-hidden="true"
        className="absolute top-9 left-(--track-x) size-4 -translate-1/2 rounded-full border-2 border-muted bg-bg md:size-5"
      >
        <span className="absolute -inset-0.5 scale-0 rounded-full bg-accent transition-transform duration-300 ease-out group-focus-within/row:scale-100 group-hover/row:scale-100 motion-reduce:transition-none" />
      </span>
      {/* Dengan gambar: di samping teks, atau di bawah judul di HP. Tanpa gambar, teksnya memakai seluruh lebar. */}
      <article className={`relative py-5 ${cover ? 'sm:grid sm:grid-cols-[minmax(0,1fr)_11rem] sm:grid-rows-[auto_1fr] sm:gap-x-7' : ''}`}>
        <h2 className="text-2xl leading-8 font-bold tracking-tight text-balance">
          {/* Seluruh barisnya bisa diklik lewat lapisan di atas tautan ini. */}
          <a
            href={articleUrl(article)}
            className="decoration-accent decoration-3 underline-offset-6 outline-none group-hover/row:underline after:absolute after:-inset-x-3 after:inset-y-1 after:rounded-xl after:outline-offset-0 after:outline-accent focus-visible:after:outline-3"
          >
            {article.title}
          </a>
        </h2>
        {cover && (
          // Judulnya sudah menjadi nama tautan ini, jadi gambarnya tidak dibacakan lagi.
          <img
            {...cover}
            alt=""
            sizes="(min-width: 40rem) 11rem, calc(100vw - 4.5rem)"
            loading={lazy ? 'lazy' : undefined}
            decoding="async"
            className="my-3 aspect-16/9 w-full rounded-lg border border-line object-cover object-top sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-1 sm:mb-0"
          />
        )}
        <div>
          <p className="mt-2 max-w-[62ch] text-pretty text-muted">{article.summary}</p>
          <div className="mt-3">
            <ArticleMeta article={article} />
          </div>
        </div>
      </article>
    </li>
  )
}

function Empty() {
  return (
    <div className="relative grow pt-5 pb-16 pl-(--rail)">
      <TrackLine />
      <span
        aria-hidden="true"
        className="absolute top-9 left-(--track-x) size-4 -translate-1/2 rounded-full border-2 border-accent bg-bg md:size-5"
      />
      <h2 className="text-2xl leading-8 font-bold tracking-tight">No articles yet</h2>
      <p className="mt-1 max-w-[46ch] text-pretty text-muted">New articles will appear here. Until then, you can look at what I have built.</p>
      <ButtonLink href="/#projects" variant="solid" className="mt-5 inline-flex min-h-12 px-5">
        See the projects
      </ButtonLink>
    </div>
  )
}
