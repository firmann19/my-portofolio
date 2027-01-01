const MOBILE_MAX = 767
const MOBILE_MARGIN = 20
const MARGIN_SHARE = 0.08
const CONTENT_MAX = 1456

/**
 * Jarak kolom halaman dari tepi kiri dan kanan, dalam px. Dipakai objek 3D supaya sejajar dengan teks.
 * Samakan dengan --page-edge di src/styles/index.css.
 */
export const pageMargin = (width: number) =>
  width <= MOBILE_MAX ? MOBILE_MARGIN : Math.max(width * MARGIN_SHARE, (width - CONTENT_MAX) / 2)
