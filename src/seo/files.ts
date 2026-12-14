/**
 * 產生建置時輸出的 `robots.txt` 全文，由 `src/pages/robots.txt.ts` 端點輸出。
 *
 * sitemap 由 `@astrojs/sitemap` 整合產生；本檔案只負責指向它的檔名。
 */

import { site } from '../data'
import { toAbsoluteUrl } from './escape'

/** `@astrojs/sitemap` 預設輸出的索引檔名（位於輸出目錄根部）。 */
const SITEMAP_FILENAME = 'sitemap-index.xml'

/** 回傳 robots.txt 全文：允許所有爬蟲，並指向 sitemap 的絕對網址。 */
export function renderRobots(): string {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${toAbsoluteUrl(site.url, SITEMAP_FILENAME)}`,
    '',
  ].join('\n')
}
