import type { APIRoute } from 'astro'
import { contentFor } from '../../data/content'
import { renderHumansTxt } from '../../seo'

/** 建置時輸出 `dist/en/humans.txt`：由英文內容產生、給人讀的純文字。 */
export const GET: APIRoute = () =>
  new Response(renderHumansTxt(contentFor('en')), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
