import type { SkillLayer } from '@/data/portfolio'
import type { Theme } from './theme'

/** Warna dasar bersama untuk Arka, panel skill, dan aksen halaman. */
export interface StudioPalette {
  /** Permukaan utama: mantel dan panel. */
  graphite: string
  /** Bagian lebih gelap: visor, sisi dalam, sela. */
  shade: string
  /** Rangka dan tepi logam. */
  metal: string
  /** Pantulan tepi supaya siluet terbaca di latar. */
  rim: string
  /** Satu-satunya warna aksen. */
  accent: string
}

export const STUDIO_PALETTES: Record<Theme, StudioPalette> = {
  dark: { graphite: '#262b34', shade: '#0c0f15', metal: '#717b8a', rim: '#93a0b4', accent: '#d08a5b' },
  light: { graphite: '#343a45', shade: '#14181f', metal: '#8a94a3', rim: '#5d6776', accent: '#b5652f' },
}

/** Warna satu kelompok skill: biasa, dan saat skill dipilih. */
export interface SkillTone {
  rest: string
  lit: string
}

/** Tembaga untuk fokus utama (frontend); dua lainnya sengaja lebih redam. Semuanya dibaca di atas panel gelap. */
export const SKILL_TONES: Record<Theme, Record<SkillLayer, SkillTone>> = {
  dark: {
    frontend: { rest: '#d08a5b', lit: '#f0a672' },
    backend: { rest: '#8298b5', lit: '#abc4e4' },
    database: { rest: '#83a398', lit: '#a9cfc1' },
  },
  light: {
    frontend: { rest: '#e09a69', lit: '#f5ab78' },
    backend: { rest: '#94abca', lit: '#b3ccec' },
    database: { rest: '#95b7ab', lit: '#b1d8ca' },
  },
}

/** Nama skill di panel. Panelnya gelap di kedua tema, jadi tulisannya selalu terang. */
export const PANEL_INKS: Record<Theme, SkillTone> = {
  dark: { rest: '#e6eaf1', lit: '#ffffff' },
  light: { rest: '#f1f4f8', lit: '#ffffff' },
}

/** Cahaya adegan dan warna lantai di bawah Arka. */
export interface StudioLight {
  /** Cahaya sekitar dari atas dan dari bawah. */
  sky: string
  ground: string
  ambient: number
  /** Cahaya utama, yang membentuk bayangan. */
  key: number
  fill: number
  shadow: number
  /** Pendar (gelap) atau bayangan (terang) di lantai. */
  floor: string
  floorOpacity: number
}

export const STUDIO_LIGHTS: Record<Theme, StudioLight> = {
  dark: { sky: '#dbe6ff', ground: '#3a4664', ambient: 1.6, key: 2.4, fill: 0.5, shadow: 0.7, floor: '#4a5670', floorOpacity: 0.5 },
  light: { sky: '#ffffff', ground: '#aab6cf', ambient: 2.1, key: 1.6, fill: 0.4, shadow: 0.6, floor: '#64748b', floorOpacity: 0.4 },
}
