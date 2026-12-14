import type { APIRoute } from 'astro'
import { renderRobots } from '../seo'

/** 建置時輸出 `dist/robots.txt`。 */
export const GET: APIRoute = () =>
  new Response(renderRobots(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
