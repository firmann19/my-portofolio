/**
 * Memanggil `refresh` setiap kali letak sebuah section bisa berubah: jendela diubah ukurannya, font selesai dimuat,
 * atau kotak pesan ditarik. Tiap section diamati sendiri, karena perubahan di dua section bisa saling meniadakan
 * sehingga tinggi halaman tetap sama. Mengembalikan fungsi untuk berhenti.
 */
export function watchLayout(section: HTMLElement, refresh: () => void) {
  const observer = new ResizeObserver(refresh)
  for (const element of section.parentElement?.children ?? [section]) observer.observe(element)
  window.addEventListener('resize', refresh)
  return () => {
    observer.disconnect()
    window.removeEventListener('resize', refresh)
  }
}
