/** Gambar garis sederhana per label, dalam kotak 24x24. Label lain tampil sebagai teks biasa. */
const ICONS: Record<string, string> = {
  github:
    'M9 20.5v-3.2c0-.8.2-1.3.6-1.7-2.8-.3-5.1-1.5-5.1-5 0-1.2.4-2.2 1.1-3-.2-.9-.2-2 .2-3.1 1.1 0 2.2.5 3.1 1.2a11 11 0 0 1 6.2 0c.9-.7 2-1.2 3.1-1.2.4 1.1.4 2.2.2 3.1.7.8 1.1 1.8 1.1 3 0 3.5-2.3 4.7-5.1 5 .4.4.6.9.6 1.7v3.2M9 18.3c-2.6.8-3.6-.7-4.6-1.8',
  linkedin: 'M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5ZM8 11v5.5M8 7.6v.1M12 16.5V11M12 13.5c0-1.5 1-2.5 2.2-2.5s2.1.9 2.1 2.5v3',
  email: 'M5.5 5h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 7.5l8 5.7 8-5.7',
  whatsapp:
    'M3.5 20.5l1.3-4.3a8.5 8.5 0 1 1 3.1 3zM8.8 8.6c-.3 3.4 3 6.7 6.4 6.6l.9-1.7-2.1-1.2-.9.8a5 5 0 0 1-2.3-2.3l.9-.9-1.1-2.1z',
}

export const socialIcon = (label: string): string | undefined => ICONS[label.toLowerCase()]
