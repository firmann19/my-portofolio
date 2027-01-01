import { useCallback, useSyncExternalStore } from 'react'
import { PAGE_BACKGROUND, type Theme } from '@/config/theme'

const STORAGE_KEY = 'theme'
const listeners = new Set<() => void>()

/** <html data-theme> adalah sumber kebenaran; skrip di index.html memasangnya sebelum React jalan. */
const readTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAGE_BACKGROUND[theme])
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Penyimpanan diblokir: tema tetap berganti, hanya tidak diingat.
  }
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
  }
}

/** Halaman blog dibuat saat build dengan tema bawaan, lalu menyesuaikan diri di browser. */
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => 'dark')
  const toggleTheme = useCallback(() => applyTheme(readTheme() === 'dark' ? 'light' : 'dark'), [])
  return [theme, toggleTheme]
}
