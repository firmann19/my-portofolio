import type { SkillLayer } from '@/data/portfolio'

/** Tanda yang sama dengan panel 3D: </> untuk frontend, { } untuk backend, dan lapisan untuk database. */
const MARKS: Record<SkillLayer, string> = {
  frontend: 'M6 4.5 1.5 9 6 13.5M14 4.5 18.5 9 14 13.5M11.5 3 8.5 15',
  backend:
    'M7.5 2.5C5 2.5 5 4 5 5.5S5 9 2.5 9C5 9 5 11 5 12.5s0 3 2.5 3M12.5 2.5c2.5 0 2.5 1.5 2.5 3S15 9 17.5 9c-2.5 0-2.5 2-2.5 3.5s0 3-2.5 3',
  database: 'm10 2 8 3.5-8 3.5-8-3.5ZM2 9l8 3.5L18 9M2 12.5 10 16l8-3.5',
}

export function SkillIcon({ layer }: { layer: SkillLayer }) {
  return (
    // Margin negatif: ikon hanya memakan sedikit tempat, jadi tombol tetap ringkas.
    <svg
      viewBox="0 0 20 18"
      aria-hidden="true"
      className="-mr-0.5 -ml-1.5 h-[18px] w-5 shrink-0 self-center fill-none stroke-current stroke-[1.6] [stroke-linecap:round] [stroke-linejoin:round]"
    >
      <path d={MARKS[layer]} />
    </svg>
  )
}
