/**
 * 終端機 `test` 的檢查：每一項都在執行當下讀取頁面，只讀不改，結果如實回傳。
 * 回傳沒通過的項目（最多幾個、可直接印出的文字）；空陣列代表通過。
 */
export type CheckId = 'anchors' | 'images' | 'h1' | 'rel' | 'ids' | 'headings'

/** 每一項最多列出幾個沒通過的例子。 */
const SAMPLE = 3

function sample(items: readonly string[]): readonly string[] {
  return items.length > SAMPLE ? [...items.slice(0, SAMPLE), '…'] : items
}

/** 片段的百分比編碼解開後的樣子；編碼不合法（例如 `#100%`）時照原樣比對。 */
function decoded(fragment: string) {
  try {
    return decodeURIComponent(fragment)
  } catch {
    return fragment
  }
}

/** 相對於目前頁面解析網址；無法解析時是 undefined。 */
function parsed(href: string) {
  try {
    return new URL(href, location.href)
  } catch {
    return undefined
  }
}

const checks: Record<CheckId, (colon: string) => readonly string[]> = {
  anchors() {
    const missing = Array.from(document.querySelectorAll('a[href^="#"]'), (link) => link.getAttribute('href') ?? '')
      .filter((href) => href.length > 1 && !document.getElementById(href.slice(1)) && !document.getElementById(decoded(href.slice(1))))
    return [...new Set(missing)]
  },
  images() {
    return Array.from(document.images)
      .filter((image) => !image.hasAttribute('alt'))
      .map((image) => image.getAttribute('src') ?? '<img>')
  },
  h1() {
    const count = document.querySelectorAll('h1').length
    return count === 1 ? [] : [`h1 × ${count}`]
  },
  rel() {
    // 用屬性值而不是 `.href`：SVG 裡的 <a> 的 href 不是字串。rel 的關鍵字不分大小寫。
    return Array.from(document.querySelectorAll('a[href]'), (link) => ({
      href: link.getAttribute('href') ?? '',
      rel: (link.getAttribute('rel') ?? '').toLowerCase().split(/\s+/),
    }))
      .filter(({ href, rel }) => {
        const url = parsed(href)
        return url !== undefined && /^https?:$/.test(url.protocol) && url.origin !== location.origin && !rel.includes('noreferrer')
      })
      .map(({ href }) => href)
  },
  ids() {
    const seen = new Set<string>()
    const repeated = new Set<string>()
    for (const { id } of document.querySelectorAll('[id]')) {
      if (seen.has(id)) repeated.add(`#${id}`)
      seen.add(id)
    }
    return [...repeated]
  },
  /** `colon` 是標題層級與標題文字之間的標點，取自 data/terminal.ts（與頁面共用 labels.ts 的 phrasing）。 */
  headings(colon) {
    const skips: string[] = []
    let previous = 0
    for (const heading of document.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      const level = Number(heading.tagName[1])
      if (level > previous + 1) skips.push(`h${previous || '?'} → h${level}${colon}${heading.textContent?.trim().slice(0, 16) ?? ''}`)
      previous = level
    }
    return skips
  },
}

export const checkOrder: readonly CheckId[] = ['anchors', 'images', 'h1', 'rel', 'ids', 'headings']

export function runCheck(id: CheckId, colon: string): readonly string[] {
  return sample(checks[id](colon))
}
