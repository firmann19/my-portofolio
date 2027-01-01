import { Cursor } from '@/components/cursor/cursor'
import { Footer } from '@/components/layout/footer/footer'
import { Header } from '@/components/layout/header/header'
import { NightSky } from '@/components/background/night-sky'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useTheme } from '@/hooks/use-theme'
import type { PageData } from '@/types/page-data'
import { ArticlePage } from './blog/article-page'
import { BlogList } from './blog/blog-list'
import { NotFoundPage } from './not-found/not-found-page'
import { SupportPage } from './support/support-page'

/** Letak tiap jenis halaman, untuk logo dan menu. */
const PLACES = { list: 'blogs', article: 'blogs', support: 'support', missing: '404' } as const

interface SitePageProps {
  data: PageData
  /** Isi artikel yang sudah menjadi HTML saat build. */
  body: string
}

/** Kerangka semua halaman selain halaman utama. Tidak memuat adegan 3D, GSAP, atau Lenis. */
export function SitePage({ data, body }: SitePageProps) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [theme, toggleTheme] = useTheme()

  return (
    <div className="flex min-h-svh flex-col">
      <NightSky theme={theme} reducedMotion={reducedMotion} />
      <Header place={PLACES[data.kind]} theme={theme} onToggleTheme={toggleTheme} reducedMotion={reducedMotion} />
      <main className="site-page page-frame pointer-events-auto relative z-10 flex grow flex-col pt-16">
        <Content data={data} body={body} />
      </main>
      <Footer reducedMotion={reducedMotion} current={data.kind === 'support' ? '/support/' : data.kind === 'missing' ? undefined : '/blogs/'} />
      <Cursor theme={theme} reducedMotion={reducedMotion} />
    </div>
  )
}

function Content({ data, body }: SitePageProps) {
  switch (data.kind) {
    case 'list':
      return <BlogList articles={data.articles} />
    case 'article':
      return <ArticlePage {...data} body={body} />
    case 'support':
      return <SupportPage />
    case 'missing':
      return <NotFoundPage />
  }
}
