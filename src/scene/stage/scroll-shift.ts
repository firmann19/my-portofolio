import { readSceneScroll } from '@/stores/scene-scroll'
import type { ScrollKey } from '../layout/composition'
import { atDepth } from '../shared/camera'

/** Geseran tegak di dunia untuk benda yang menempel pada satu bagian halaman. */
export const shiftOf = (scroll: ScrollKey | null, pixel: number, z: number) => (scroll ? atDepth(-readSceneScroll()[scroll] * pixel, z) : 0)
