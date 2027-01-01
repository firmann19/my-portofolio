import { Color } from 'three'

/** Warna kelompok untuk benda padat: lebih pekat daripada warna garis dan tandanya. */
export const toTileColor = (tone: string) => new Color(tone).offsetHSL(0, 0.16, -0.08)
