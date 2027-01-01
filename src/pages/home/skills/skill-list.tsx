import { layerLabels, skillLayers, skills, type Skill } from '@/data/portfolio'
import { playKey } from '@/utils/key-sound'
import { SkillIcon } from './skill-icon'

interface SkillListProps {
  activeSkillId: string | null
  onActiveSkillChange: (id: string | null) => void
  /** Dipanggil sebelum skill-nya dipilih, supaya lapisannya sempat dibuka dulu. */
  onSkillFocus?: (skill: Skill) => void
}

/** Semua skill sebagai tombol. Kalau adegan 3D berjalan, daftar ini hanya untuk keyboard dan pembaca layar. */
export function SkillList({ activeSkillId, onActiveSkillChange, onSkillFocus }: SkillListProps) {
  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-card p-5 md:p-8">
      {skillLayers.map((layer) => (
        <div key={layer}>
          <h3 id={`skills-${layer}`} className="text-lg font-bold">
            {layerLabels[layer]}
          </h3>
          <ul aria-labelledby={`skills-${layer}`} className="mt-3 flex flex-wrap gap-2">
            {skills
              .filter((skill) => skill.layer === layer)
              .map((skill) => {
                const { id, name, description } = skill
                return (
                  <li key={id}>
                    <button
                      type="button"
                      aria-describedby={`skill-${id}`}
                      onMouseEnter={() => onActiveSkillChange(id)}
                      onMouseLeave={() => onActiveSkillChange(null)}
                      onFocus={() => {
                        onSkillFocus?.(skill)
                        onActiveSkillChange(id)
                      }}
                      onBlur={() => onActiveSkillChange(null)}
                      onClick={() => {
                        onActiveSkillChange(id)
                        playKey('tap', skill)
                      }}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3.5 font-medium transition-colors motion-reduce:transition-none ${
                        id === activeSkillId ? 'bg-fg text-bg' : 'bg-raised [&>svg]:text-accent'
                      }`}
                    >
                      <SkillIcon layer={layer} />
                      {name}
                    </button>
                    <span id={`skill-${id}`} className="sr-only">
                      {description}
                    </span>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
    </div>
  )
}
