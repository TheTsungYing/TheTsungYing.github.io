import type { APIRoute } from 'astro'
import { contentFor } from '../data/content'
import { renderLlmsTxt } from '../seo'

/** 建置時輸出 `dist/llms.txt`：由預設語言（繁體中文）的 `src/data/` 內容產生、給 AI 讀的 Markdown。 */
export const GET: APIRoute = () =>
  new Response(renderLlmsTxt(contentFor('zh-Hant')), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
