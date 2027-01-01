import { useCallback, useEffect, useReducer } from 'react'
import type { SectionId, SkillLayer } from '@/data/portfolio'
import { REST_RADIUS } from '@/pages/home/hooks/use-pointer-leads'

interface SkillState {
  section: SectionId
  /** Lapisan yang sedang dibaca menurut posisi gulir. */
  layer: SkillLayer | null
  /** Dipilih dari daftar tombol: keyboard, pembaca layar, atau halaman tanpa 3D. */
  listed: string | null
  /** Ubin 3D di bawah pointer atau yang terakhir diketuk. */
  pointed: string | null
  /** false setelah lapisan berganti atau tombol difokus, sampai pointernya sungguh digerakkan. */
  pointerLeads: boolean
}

type SkillEvent =
  | { type: 'section'; section: SectionId }
  | { type: 'layer'; layer: SkillLayer | null }
  | { type: 'list'; id: string | null }
  | { type: 'point'; id: string | null }
  | { type: 'move' }

function reduce(state: SkillState, event: SkillEvent): SkillState {
  switch (event.type) {
    case 'section':
      // Tab dari bagian lain sudah memilih skill sebelum Skills menjadi bagian yang aktif; yang itu dipertahankan.
      return {
        ...state,
        section: event.section,
        listed: event.section === 'skills' ? state.listed : null,
        pointed: null,
        pointerLeads: false,
      }
    case 'layer':
      // Pilihan yang memang sedang tidak ditampilkan dibiarkan: adegan 3D masih mencatatnya.
      return { ...state, layer: event.layer, listed: null, pointed: state.pointerLeads ? null : state.pointed, pointerLeads: false }
    case 'list':
      return { ...state, listed: event.id, pointed: null, pointerLeads: false }
    case 'point':
      return { ...state, pointed: event.id }
    case 'move':
      return { ...state, pointerLeads: true }
  }
}

/**
 * Skill yang ditampilkan di Skills. Saat halaman digulir, ubin 3D bergeser di bawah mouse yang diam;
 * itu bukan pilihan pengunjung, jadi lapisan yang baru dibuka tetap diperkenalkan dulu.
 */
export function useActiveSkill(section: SectionId) {
  const [state, dispatch] = useReducer(reduce, {
    section,
    layer: null,
    listed: null,
    pointed: null,
    pointerLeads: false,
  })
  const { pointerLeads } = state
  if (state.section !== section) dispatch({ type: 'section', section })

  useEffect(() => {
    if (pointerLeads) return
    let rest: { x: number; y: number } | null = null
    const move = ({ clientX: x, clientY: y }: PointerEvent) => {
      rest ??= { x, y }
      if (Math.hypot(x - rest.x, y - rest.y) > REST_RADIUS) dispatch({ type: 'move' })
    }
    const press = () => dispatch({ type: 'move' })
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', press, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
    }
  }, [pointerLeads])

  return {
    skillLayer: state.layer,
    activeSkillId: (pointerLeads ? state.pointed : null) ?? state.listed,
    changeSkillLayer: useCallback((layer: SkillLayer | null) => dispatch({ type: 'layer', layer }), []),
    listSkill: useCallback((id: string | null) => dispatch({ type: 'list', id }), []),
    pointSkill: useCallback((id: string | null) => dispatch({ type: 'point', id }), []),
  }
}
