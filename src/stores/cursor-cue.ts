import type { SkillLayer } from '@/data/portfolio'

/** Ditulis adegan 3D, dibaca kursor di tiap frame. */
export const cursorCue: { card: SkillLayer | null; pressed: boolean } = { card: null, pressed: false }
