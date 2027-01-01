import { ButtonLink } from '@/components/ui/button-link'
import type { Project } from '@/data/portfolio'

/** Label bergaya kunci objek, misalnya "problem:". */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid items-baseline gap-x-3 @sm:grid-cols-[5rem_1fr]">
      <dt className="font-mono text-sm text-accent">{label}:</dt>
      <dd className="min-w-0 wrap-break-word text-pretty">{value}</dd>
    </div>
  )
}

export function ProjectDetails({ project }: { project: Project }) {
  const { title, summary, stack, problem, solution, result, role, demoUrl, repoUrl } = project
  const details = [
    { label: 'problem', value: problem },
    { label: problem ? 'solution' : 'built', value: solution },
    { label: 'result', value: result },
    { label: 'role', value: role },
  ].filter((detail): detail is { label: string; value: string } => Boolean(detail.value))

  return (
    <div className="@container">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h3 className="text-2xl leading-tight font-bold tracking-tight wrap-break-word">{title}</h3>
        {stack.length > 0 && (
          <ul aria-label="Technologies" className="flex flex-wrap gap-2">
            {stack.map((name) => (
              <li key={name} className="rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-sm">
                {name}
              </li>
            ))}
          </ul>
        )}
        {(demoUrl || repoUrl) && (
          <div className="flex flex-wrap gap-2 @2xl:ml-auto">
            {demoUrl && (
              <ButtonLink href={demoUrl} variant="solid" external className="inline-flex min-h-11 px-3">
                Visit site<span className="sr-only">: {title}</span>
              </ButtonLink>
            )}
            {repoUrl && (
              <ButtonLink href={repoUrl} variant="outline" external className="inline-flex min-h-11 px-3">
                Code<span className="sr-only">: {title}</span>
              </ButtonLink>
            )}
          </div>
        )}
      </div>
      <p className="mt-2 text-pretty text-muted">{summary}</p>
      {details.length > 0 && (
        <dl className="mt-3 grid gap-y-1.5 border-t border-line pt-3">
          {details.map((detail) => (
            <Detail key={detail.label} {...detail} />
          ))}
        </dl>
      )}
    </div>
  )
}
