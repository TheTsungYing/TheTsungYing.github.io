import type { APIRoute } from 'astro'
import { contentFor } from '../data/content'
import { renderHumansTxt } from '../seo'

/** 建置時輸出 `dist/humans.txt`：由預設語言（繁體中文）的 `src/data/` 內容產生、給人讀的純文字。 */
export const GET: APIRoute = () =>
  new Response(renderHumansTxt(contentFor('zh-Hant')), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
