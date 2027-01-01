import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import type { PageData } from '@/types/page-data'
import { SitePage } from './site-page'

/** Dipanggil plugins/blogs.ts di Node. Hasilnya harus sama persis dengan yang dirender main.tsx di browser. */
export const render = (data: PageData, body: string) =>
  renderToString(
    <StrictMode>
      <SitePage data={data} body={body} />
    </StrictMode>,
  )
