import { skillLayers, type SkillLayer } from '@/data/portfolio'
import { writeSceneScroll } from '@/stores/scene-scroll'
import { onSmoothScroll } from '@/utils/scroll-frame'
import { watchLayout } from '@/utils/watch-layout'

/** Panjang gulir tiap babak, dalam tinggi layar: gambaran utuh dulu, lalu satu babak per lapisan. */
const OVERVIEW = 0.35
const LAYER = 0.6

/** Tinggi jalurnya: semua babak, ditambah satu layar untuk panggung yang menempel di bawah header. */
export const TRACK_HEIGHT = `calc(${(1 + OVERVIEW + skillLayers.length * LAYER) * 100}svh - 4rem)`

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const find = (root: HTMLElement, name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)

function measure(section: HTMLElement) {
  const stage = find(section, 'stage')
  const header = stage ? parseFloat(getComputedStyle(stage).top) || 0 : 0
  const travel = (find(section, 'track')?.offsetHeight ?? 0) - (stage?.offsetHeight ?? 0)
  return {
    /** Posisi gulir saat panggung mulai menempel. */
    start: section.getBoundingClientRect().top + window.scrollY - header,
    travel,
    screen: travel / (OVERVIEW + skillLayers.length * LAYER),
  }
}

export interface SkillsTracker {
  /** Menggulir ke babak satu lapisan, kecuali kalau lapisan itu memang sedang dibuka. */
  show: (layer: SkillLayer) => void
  stop: () => void
}

/** Menentukan lapisan yang sedang dibaca, menggambar garis kemajuannya, dan memberi tahu adegan 3D letak panggungnya. */
export function trackSkills(
  section: HTMLElement,
  animated: boolean,
  onLayerChange: (layer: SkillLayer | null) => void,
): SkillsTracker {
  const line = find(section, 'line')
  const nodes = [...section.querySelectorAll<HTMLElement>('[data-part="node"]')]
  let size = measure(section)
  let reported: SkillLayer | null | undefined

  const draw = () => {
    const passed = window.scrollY - size.start
    // Benda 3D di pembuka dan di sini ikut bergeser bersama teksnya. Hero ada di paling atas halaman.
    writeSceneScroll({ hero: -window.scrollY, skills: Math.max(-passed, 0) + Math.min(size.travel - passed, 0) })

    const index = Math.min(skillLayers.length - 1, Math.floor((passed / size.screen - OVERVIEW) / LAYER))
    const layer = skillLayers[index] ?? null
    if (layer !== reported) {
      reported = layer
      nodes.forEach((node, position) => node.toggleAttribute('data-lit', position <= index))
      onLayerChange(layer)
    }

    // Garisnya sampai di titik berikutnya tepat saat lapisan itu dibuka.
    const exact = clamp((passed / size.screen - OVERVIEW) / (LAYER * (skillLayers.length - 1)))
    const stepped = Math.max(0, index) / (skillLayers.length - 1)
    if (line) line.style.transform = `scaleY(${animated ? exact : stepped})`
  }

  const refresh = () => {
    size = measure(section)
    draw()
  }

  const stopWatching = watchLayout(section, refresh)
  window.addEventListener('scroll', draw, { passive: true })
  const stopSmooth = onSmoothScroll(draw)
  draw()

  return {
    show: (layer) => {
      const from = size.start + (OVERVIEW + skillLayers.indexOf(layer) * LAYER) * size.screen
      if (window.scrollY >= from && window.scrollY < from + LAYER * size.screen) return
      window.scrollTo({ top: from + (LAYER * size.screen) / 2, behavior: 'instant' })
      // Tidak menunggu event scroll: lapisannya harus sudah berganti sebelum skill-nya dipilih.
      draw()
    },
    stop: () => {
      stopWatching()
      window.removeEventListener('scroll', draw)
      stopSmooth()
      line?.removeAttribute('style')
    },
  }
}
