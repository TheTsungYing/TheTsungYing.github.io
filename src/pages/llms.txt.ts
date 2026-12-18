import type { APIRoute } from 'astro'
import { renderLlmsTxt } from '../seo'

/** 建置時輸出 `dist/llms.txt`：由 `src/data/` 產生、給 AI 讀的 Markdown。 */
export const GET: APIRoute = () =>
  new Response(renderLlmsTxt(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
