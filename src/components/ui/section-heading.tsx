interface SectionHeadingProps {
  id: string
  title: string
  description?: string
}

/** Latar seukuran teks, supaya tetap terbaca saat lewat di depan objek 3D. */
export function SectionHeading({ id, title, description }: SectionHeadingProps) {
  return (
    <div className="-mx-2 max-w-2xl py-3">
      <h2 id={id} className="w-fit rounded-lg bg-bg px-2 text-4xl leading-tight font-bold tracking-tight text-balance md:text-5xl">
        {title}
      </h2>
      {description && <p className="mt-2 w-fit max-w-[55ch] rounded-lg bg-bg px-2 py-1 text-lg text-muted text-pretty">{description}</p>}
    </div>
  )
}
