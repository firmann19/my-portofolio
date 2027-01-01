import { useLayoutEffect, useRef, useState } from 'react'
import { layerLabels, skillLayers, skills, type Skill, type SkillLayer } from '@/data/portfolio'
import { SkillIcon } from './skill-icon'

const OUT_TIME = 90
const IN_TIME = 260

interface Caption {
  id: string
  layer: SkillLayer | null
  label: string
  name: string
  text: string
}

/** Skill yang dipilih didahulukan, lalu lapisan yang sedang dibaca, lalu gambaran utuhnya. */
function describe(skill: Skill | undefined, layer: SkillLayer | null): Caption {
  if (skill) {
    const { id, name, description } = skill
    return { id, name, layer: skill.layer, label: layerLabels[skill.layer], text: description }
  }
  if (layer) {
    const names = skills.filter((item) => item.layer === layer).map(({ name }) => name)
    return {
      id: `layer-${layer}`,
      layer,
      label: `Layer ${skillLayers.indexOf(layer) + 1} of ${skillLayers.length}`,
      name: layerLabels[layer],
      text: names.join(', '),
    }
  }
  return {
    id: 'overview',
    layer: null,
    label: `${skillLayers.length} layers`,
    name: 'Full stack',
    text: 'Frontend, backend, and database.',
  }
}

interface SkillCaptionProps {
  skill: Skill | undefined
  layer: SkillLayer | null
  reducedMotion: boolean
}

/**
 * Nama besar dan satu kalimat. Hanya ada satu teks di halaman: yang lama memudar dulu, baru isinya diganti,
 * jadi dua teks tidak pernah bertumpuk walau pilihannya berganti cepat.
 */
export function SkillCaption({ skill, layer, reducedMotion }: SkillCaptionProps) {
  const next = describe(skill, layer)
  const [shown, setShown] = useState(next)
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef(next)
  const changing = next.id !== shown.id

  useLayoutEffect(() => {
    latest.current = next
  })

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    if (reducedMotion) {
      element.style.opacity = ''
      if (changing) setShown(latest.current)
      return
    }
    const from = Number(getComputedStyle(element).opacity)
    if (!changing && from === 1) return

    const animation = changing
      ? element.animate({ opacity: [from, 0] }, { duration: OUT_TIME * from, fill: 'forwards' })
      : element.animate(
          { opacity: [from, 1], transform: [`translateY(${(1 - from) * 10}px)`, 'none'] },
          { duration: IN_TIME, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
        )
    element.style.opacity = changing ? '0' : ''
    if (changing) animation.onfinish = () => setShown(latest.current)
    return () => {
      // Kalau disela di tengah jalan, gerakan berikutnya mulai dari keadaan ini.
      if (animation.playState === 'running') element.style.opacity = getComputedStyle(element).opacity
      animation.cancel()
    }
  }, [changing, shown.id, reducedMotion])

  return (
    <div ref={box} className="@container">
      <p className="flex h-6 items-center gap-2 font-mono text-sm text-accent">
        {shown.layer && (
          <span className="ml-1.5 flex">
            <SkillIcon layer={shown.layer} />
          </span>
        )}
        {shown.label}
      </p>
      {/* Ukurannya ikut lebar kolom supaya nama terpanjang tetap satu baris. */}
      <p className="mt-1 text-[min(14.5cqi,2.25rem)] leading-tight font-bold tracking-tight whitespace-nowrap md:mt-2 md:text-[min(14.5cqi,3.5rem)]">
        {shown.name}
      </p>
      <p className="mt-1 max-w-[34ch] text-pretty text-muted md:mt-3 lg:text-lg">{shown.text}</p>
    </div>
  )
}
