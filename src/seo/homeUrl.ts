import type { Locale } from '../data/locales'
import type { Site } from '../data/types'
import { toAbsoluteUrl } from './escape'

/** 某一種語言首頁的完整網址；預設語言就是 `site.url`。`<head>` 與 llms.txt 共用。 */
export function homeUrl(site: Site, locale: Locale): string {
  return locale.path === '/' ? site.url : toAbsoluteUrl(site.url, locale.path)
}
