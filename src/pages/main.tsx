import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import '@/styles/index.css'
import '@/styles/pages.css'
import type { PageData } from '@/types/page-data'
import { SitePage } from './site-page'

const root = document.getElementById('root')!
const data = JSON.parse(document.getElementById('page-data')!.textContent) as PageData
// Isi artikel tidak dikirim dua kali: diambil dari HTML yang sudah tampil.
const body = root.querySelector('[data-part="body"]')?.innerHTML ?? ''

hydrateRoot(
  root,
  <StrictMode>
    <SitePage data={data} body={body} />
  </StrictMode>,
)
