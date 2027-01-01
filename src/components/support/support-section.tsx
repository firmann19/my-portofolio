import { useState } from 'react'
import { SupportCard } from './support-card'

interface SupportSectionProps {
  /** Judul artikel, atau nama halaman tempat kartunya berada. Ikut ditulis di email. */
  source: string
  title: string
  intro: string
  /** Judul halaman, bukan judul bagian. */
  main?: boolean
}

/** Bagian dukungan di akhir artikel dan di /support/. */
export function SupportSection({ source, title, intro, main }: SupportSectionProps) {
  const [sent, setSent] = useState(false)
  const Title = main ? 'h1' : 'h2'

  return (
    <section id="support" aria-labelledby="support-title" className="relative scroll-mt-16 pt-10 pb-16 pl-(--rail) md:pb-20">
      <div className="lg:max-w-[calc(100%-17rem)]">
        <div className="max-w-160 max-lg:min-h-36 max-lg:pr-32">
          <Title id="support-title" className="text-3xl leading-tight font-bold tracking-tight text-balance md:text-4xl">
            {title}
          </Title>
          <p className="mt-3 text-pretty text-muted md:text-lg">{intro}</p>
        </div>
        <div className="relative isolate mt-6 max-w-160">
          {/* Di layar sempit ia berdiri di balik tepi atas kartu. */}
          <div
            data-sent={sent || undefined}
            aria-hidden="true"
            className="support-figure absolute -top-36 right-1 -z-10 lg:top-2 lg:-right-14 lg:bottom-0 lg:translate-x-full xl:-right-[9vw] 2xl:-right-[13vw]"
          >
            {/* Di layar lebar ia ikut menemani sampai langkah terakhir. */}
            <div className="sticky top-28 h-66 lg:h-108 xl:h-[min(30rem,70svh)]">
              <span className="support-glow absolute -inset-1/4" />
              <img src="/blog/astronaut-thanks.webp" alt="" width={386} height={901} className="support-astronaut relative h-full w-auto" />
            </div>
          </div>
          <span aria-hidden="true" className="support-line absolute -bottom-16 w-0.5 -translate-x-1/2 bg-line md:-bottom-20" />
          <SupportCard source={source} onSentChange={setSent} />
        </div>
      </div>
    </section>
  )
}
