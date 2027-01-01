import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { blogs } from './plugins/blogs.ts'

// https://vite.dev/config/
export default defineConfig({
  // Setiap halaman punya file HTML sendiri. Alamat yang tidak dikenal dijawab 404, bukan halaman utama.
  appType: 'mpa',
  // Sama dengan `paths` di tsconfig.app.json.
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react(), tailwindcss(), blogs()],
})
