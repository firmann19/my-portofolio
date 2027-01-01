import { useLayoutEffect, useRef } from 'react'
import { SectionHeading } from '@/components/ui/section-heading'
import { skillLayers, skills, type SkillLayer } from '@/data/portfolio'
import { SkillCaption } from './skill-caption'
import { SkillList } from './skill-list'
import { TRACK_HEIGHT, trackSkills, type SkillsTracker } from './skills-motion'

interface SkillsProps {
  activeSkillId: string | null
  onActiveSkillChange: (id: string | null) => void
  /** Lapisan yang sedang dibaca; null di awal section, saat semuanya terlihat. */
  skillLayer: SkillLayer | null
  onSkillLayerChange: (layer: SkillLayer | null) => void
  /** false kalau objek 3D tidak tampil. */
  sceneEnabled: boolean
  reducedMotion: boolean
}

export function Skills({
  activeSkillId,
  onActiveSkillChange,
  skillLayer,
  onSkillLayerChange,
  sceneEnabled,
  reducedMotion,
}: SkillsProps) {
  const section = useRef<HTMLElement>(null)
  const tracker = useRef<SkillsTracker>(null)
  const activeSkill = skills.find((skill) => skill.id === activeSkillId)

  useLayoutEffect(() => {
    if (!sceneEnabled || !section.current) return
    const current = trackSkills(section.current, !reducedMotion, onSkillLayerChange)
    tracker.current = current
    return () => {
      tracker.current = null
      current.stop()
    }
  }, [sceneEnabled, reducedMotion, onSkillLayerChange])

  const heading = <SectionHeading id="skills-title" title="Skills" />

  if (!sceneEnabled) {
    return (
      <section id="skills" aria-labelledby="skills-title" className="page-frame section-view flex flex-col">
        {heading}
        <div className="my-auto grid gap-6 pt-(--heading-space) md:grid-cols-[34%_1fr] md:gap-8">
          {/* Di HP keterangannya menempel di atas, supaya tetap terlihat saat tombol terbawah disentuh. */}
          <div aria-hidden="true" className="sticky top-16 z-10 min-h-36 self-start bg-bg py-2 md:static md:bg-transparent">
            <SkillCaption skill={activeSkill} layer={null} reducedMotion={reducedMotion} />
          </div>
          <SkillList activeSkillId={activeSkillId} onActiveSkillChange={onActiveSkillChange} />
        </div>
      </section>
    )
  }

  return (
    <section
      ref={section}
      id="skills"
      aria-labelledby="skills-title"
      className="page-frame"
    >
      <div data-part="track" style={{ height: TRACK_HEIGHT }}>
        {/* Panggung setinggi layar yang menempel di bawah header. Judul, keterangan, dan benda 3D datang dan pergi
            bersamanya. Bagian yang kosong milik benda 3D: sisi kanan di layar lebar, tengah layar di HP. */}
        <div data-part="stage" className="sticky top-16 h-[calc(100svh-4rem)]">
          {heading}

          <div className="sr-only">
            <SkillList
              activeSkillId={activeSkillId}
              onActiveSkillChange={onActiveSkillChange}
              onSkillFocus={({ layer }) => tracker.current?.show(layer)}
            />
          </div>

          {/* Isinya sudah ada di daftar di atas, jadi tidak dibacakan dua kali. */}
          <div
            data-part="caption"
            aria-hidden="true"
            className="pl-8 max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:h-46 md:relative md:mt-(--heading-space) md:h-48.5 md:w-[34%] lg:pl-13"
          >
            <Progress />
            <div className="rounded-lg outline-offset-8 outline-accent in-[[data-part=stage]:has(:focus-visible)]:outline-3">
              <SkillCaption skill={activeSkill} layer={skillLayer} reducedMotion={reducedMotion} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Garis tiga titik, satu per lapisan. Bentuknya sama dengan garis karier di Experience. */
function Progress() {
  return (
    <div className="absolute top-3 left-0 h-32 w-4 md:h-44 lg:left-0.5 lg:w-5">
      <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-line">
        <span data-part="line" className="absolute inset-0 origin-top bg-accent" />
      </span>
      {skillLayers.map((layer, index) => (
        <span
          key={layer}
          data-part="node"
          className="group absolute left-1/2 size-3 -translate-1/2 rounded-full border-2 border-muted bg-bg"
          style={{ top: `${(index / (skillLayers.length - 1)) * 100}%` }}
        >
          <span className="absolute -inset-0.5 rounded-full bg-accent transition-transform duration-300 not-group-data-lit:scale-0 motion-reduce:transition-none" />
        </span>
      ))}
    </div>
  )
}
