/**
 * Jarak, dalam px, antara tempat sebuah bagian di layar sekarang dan tempat diamnya. Positif berarti masih di
 * bawah, negatif berarti sudah terdorong ke atas. Halaman menulisnya saat digulir, dan adegan 3D membacanya di tiap
 * frame supaya bendanya ikut bergeser bersama teksnya. Sengaja di luar state React: nilainya berubah terus.
 */
export interface SceneScroll {
  hero: number
  skills: number
  projects: number
  /** Seberapa jelas section proyek terlihat saat memudar, 0 sampai 1. Arka melepas jendela yang sudah pudar. */
  projectsShown: number
  /** Tinggi footer yang sedang terlihat di tepi bawah layar. Benda di Contact berdiri di atasnya. */
  footer: number
}

const current: SceneScroll = { hero: 0, skills: 0, projects: 0, projectsShown: 1, footer: 0 }
const listeners = new Set<() => void>()

export const readSceneScroll = (): Readonly<SceneScroll> => current

export function writeSceneScroll(next: Partial<SceneScroll>) {
  const changed = (Object.keys(next) as (keyof SceneScroll)[]).filter((key) => next[key] !== undefined && next[key] !== current[key])
  if (changed.length === 0) return
  Object.assign(current, next)
  listeners.forEach((listener) => listener())
}

/** Untuk frameloop yang hanya menggambar kalau diminta. Mengembalikan fungsi untuk berhenti. */
export function onSceneScroll(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Tepi jendela proyek di layar saat section-nya sedang diam di bawah header, dalam px. Arka berpegangan padanya. */
export interface ProjectWindow {
  right: number
  top: number
  bottom: number
  /** Bagian tepi kanan yang dekat dengan tombol: [atas, bawah]. Tangannya tidak boleh di situ. */
  busy: readonly (readonly [top: number, bottom: number])[]
}

let projectWindow: ProjectWindow | null = null
const windowListeners = new Set<() => void>()

export const readProjectWindow = () => projectWindow

/** Objeknya baru berganti kalau ukurannya berubah, jadi aman untuk useSyncExternalStore. */
export function writeProjectWindow(next: ProjectWindow) {
  if (projectWindow && JSON.stringify(projectWindow) === JSON.stringify(next)) return
  projectWindow = next
  windowListeners.forEach((listener) => listener())
}

export function onProjectWindow(listener: () => void) {
  windowListeners.add(listener)
  return () => {
    windowListeners.delete(listener)
  }
}
