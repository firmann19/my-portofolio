/** Bingkai di sekeliling sebuah tombol, dalam px layar. */
export interface Outline {
  left: number
  top: number
  width: number
  height: number
  radius: number
}

/** Yang dilakukan cincin di atas sebuah elemen: 'off' menghilang, 'text' meredup, atau menjadi bingkai elemen itu. */
export type Spot = { mode: 'off' | 'text' | 'free' } | { mode: 'dock'; outline: Outline }

/** Yang bisa ditekan. Label hanya kalau membungkus pilihannya sendiri. */
const CONTROL = 'a, button, [role="tab"], label:has(input)'
const FIELD = 'input:not([type="radio"], [type="checkbox"]), textarea, select, [contenteditable="true"]'
/** Kode QRIS tidak boleh tertimpa apa pun, supaya selalu bisa dipindai dari layar. */
const UNTOUCHED = 'img[alt^="QRIS"]'
const TEXT = 'p, h1, h2, h3, h4, li, dt, dd, pre, code, blockquote, figcaption, table, label'
/**
 * Yang sudah punya penanda tembaga sendiri saat disorot: garis di bagian yang aktif, titik di menu,
 * garis dan sorotan di footer, daftar isi.
 */
const MARKED = 'header nav a[aria-current], .site-menu-link, footer a, nav[aria-label="On this page"] a'
/** Lebih besar dari ini bukan lagi tombol, misalnya gambar proyek yang bisa diklik. */
const MAX_WIDTH = 680
const MAX_HEIGHT = 150
/** Jarak dari tombol berwarna penuh, supaya garis tembaganya tidak menempel di tombol yang juga tembaga. */
const FILLED_GAP = 4
/** Tautan tanpa bantalan kiri dan kanan butuh ruang di kedua sisinya. */
const TEXT_GAP = 10
/** Tab proyek saling menempel, jadi bingkainya di dalam. */
const TAB_INSET = 5
const DEFAULT_RADIUS = 8

const px = (value: string) => Number.parseFloat(value) || 0
const isBordered = (style: CSSStyleDeclaration) =>
  Math.min(px(style.borderTopWidth), px(style.borderRightWidth), px(style.borderBottomWidth), px(style.borderLeftWidth)) > 0
const isFilled = (style: CSSStyleDeclaration) => !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor)

/** `canDock` false selama halaman digulir: elemennya sedang bergerak, jadi cincinnya tidak berpegangan. */
export function readSpot(target: Element, canDock: boolean): Spot {
  if (target.closest(FIELD) || target.matches(UNTOUCHED)) return { mode: 'off' }
  const control = target.closest<HTMLElement>(CONTROL)
  if (!control) return { mode: target.closest(TEXT) ? 'text' : 'free' }
  // Pilihan yang sudah dipilih berwarna tembaga penuh, jadi cincinnya melebur ke situ.
  if (control.closest(MARKED) || control.querySelector('input:checked')) return { mode: 'off' }
  if (!canDock || control.matches(':disabled, [aria-disabled="true"]')) return { mode: 'free' }
  // Bingkai fokus keyboard tidak boleh tertutup atau terlihat ganda.
  if (control.matches(':focus-visible') || control.querySelector(':focus-visible')) return { mode: 'off' }

  const style = getComputedStyle(control)
  // Tautan di tengah tulisan: bingkai akan memotong baris di atas dan di bawahnya.
  if (style.display === 'inline') return { mode: 'text' }
  const outline = outlineOf(control, style)
  if (outline.width > MAX_WIDTH || outline.height > MAX_HEIGHT) return { mode: 'free' }
  return { mode: 'dock', outline }
}

/**
 * Supaya tidak ada garis ganda: elemen yang punya garis tepi ditindih tepat di garisnya, tombol berwarna penuh diberi
 * jarak, dan yang polos dibingkai sebesar area kliknya.
 */
function outlineOf(control: HTMLElement, style: CSSStyleDeclaration): Outline {
  if (isBordered(style)) {
    const filled = isFilled(style) && style.backgroundColor === style.borderTopColor
    return grow(control, style, filled ? FILLED_GAP : 0)
  }
  if (isFilled(style) && !control.matches('[role="tab"]')) return grow(control, style, FILLED_GAP)
  if (control.matches('[role="tab"]')) return { ...grow(control, style, -TAB_INSET), radius: DEFAULT_RADIUS }

  // Area kliknya lebih luas dari yang terlihat, misalnya panah bulat di tepi gambar proyek.
  for (const child of control.children) {
    const childStyle = getComputedStyle(child)
    if (isBordered(childStyle)) return grow(child, childStyle, 0)
  }
  const outline = grow(control, style, 0)
  const icon = control.querySelector(':scope > svg') !== null && outline.width <= outline.height * 1.1
  const tight = px(style.paddingLeft) < 4 && !icon && !control.matches('label')
  return tight ? { ...outline, left: outline.left - TEXT_GAP, width: outline.width + TEXT_GAP * 2 } : outline
}

function grow(element: Element, style: CSSStyleDeclaration, gap: number): Outline {
  const { left, top, width, height } = element.getBoundingClientRect()
  const radius = Math.min(px(style.borderTopLeftRadius) || DEFAULT_RADIUS, width / 2, height / 2)
  return { left: left - gap, top: top - gap, width: width + gap * 2, height: height + gap * 2, radius: radius + gap }
}
