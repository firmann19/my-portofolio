import { ButtonLink } from '@/components/ui/button-link'

export function NotFoundPage() {
  return (
    <section className="w-full max-w-160 py-16 md:py-24">
      <h1 className="text-4xl leading-tight font-bold tracking-tight md:text-5xl">Page not found</h1>
      <p className="mt-4 text-lg text-pretty text-muted">This address does not exist, or the page has moved.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/blogs/" variant="solid" className="inline-flex min-h-12 px-5">
          Read the blogs
        </ButtonLink>
        <ButtonLink href="/" variant="outline" className="inline-flex min-h-12 px-5">
          Go to the home page
        </ButtonLink>
      </div>
    </section>
  )
}
