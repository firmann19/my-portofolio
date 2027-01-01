import type { ArticleInfo } from '@/types/page-data'

const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Tanggal, lama membaca, dan topik. Draf diberi tanda; itu hanya terlihat saat pengembangan. */
export function ArticleMeta({ article }: { article: ArticleInfo }) {
  const { date, minutes, topic, draft } = article
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem] text-muted">
      <time dateTime={date}>{format.format(new Date(`${date}T00:00:00Z`))}</time>
      <span>{minutes} min read</span>
      <span>{topic}</span>
      {draft && <span className="rounded border border-accent px-1.5 text-sm leading-5 font-medium text-accent">Draft</span>}
    </p>
  )
}
