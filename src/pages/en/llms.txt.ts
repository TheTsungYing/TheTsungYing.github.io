import type { APIRoute } from 'astro'
import { contentFor } from '../../data/content'
import { renderLlmsTxt } from '../../seo'

/** 建置時輸出 `dist/en/llms.txt`：由英文內容產生、給 AI 讀的 Markdown。 */
export const GET: APIRoute = () =>
  new Response(renderLlmsTxt(contentFor('en')), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
