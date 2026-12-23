/**
 * 給看原始碼的人的兩份輸出，文字都取自頁面傳入的 `SiteContent`：
 *
 * - `renderHumansTxt`：`humans.txt` 全文，與給 AI 讀的 `llms.txt` 成對。每種語言一份，由 `src/pages/humans.txt.ts`
 *   （中文，`/humans.txt`）與 `src/pages/en/humans.txt.ts`（英文，`/en/humans.txt`）輸出；終端機的 `cat humans.txt` 向同源取得。
 * - `renderSourceComment`：首頁 HTML 最上面的註解，由 `src/layouts/BaseLayout.astro` 輸出。
 *
 * 輸出只取決於 `src/data/`：不讀時間、不連網。humans.txt 是純文字：UTF-8、LF 換行、結尾一個換行。
 */

import type { SiteContent } from '../data/content'
import { toAbsoluteUrl } from './escape'
import { homeUrl } from './homeUrl'

const HUMANS_FILENAME = 'humans.txt'
const LLMS_FILENAME = 'llms.txt'

/**
 * `neofetch` 裡屬於使用技術的欄位，依序輸出。其餘欄位（主機、外觀，以及「你正在用的這個」之類）
 * 只在終端機裡成立，不列。
 */
const TECH_KEYS = ['Framework', 'UI', 'CSS', 'Language', 'Sky', 'Font'] as const

/** 網站使用的技術，與終端機 `neofetch` 同一份資料；欄位改名或移除時讓建置失敗。 */
function techRows(content: SiteContent): readonly (readonly [string, string])[] {
  if (content.terminal === undefined) return []
  const values = new Map<string, string>(content.terminal.terminal.neofetch.rows.map(([key, value]) => [key, value]))
  return TECH_KEYS.map((key) => {
    const value = values.get(key)
    if (value === undefined) throw new Error(`humans.txt 找不到 neofetch 的欄位：${key}`)
    return [key, value]
  })
}

/** 回傳 humans.txt 全文。小節標題寫成 `/* … *\/`，是 humans.txt 的慣用格式；小節之間空一行。 */
export function renderHumansTxt(content: SiteContent): string {
  const { site, sourceRepository, humans } = content
  const { contactLabels, footerLabels, phrasing } = content.labels
  const { lead, team, tech, links } = humans.humansTxt
  const home = homeUrl(site, content.locale)
  const section = (title: string, rows: readonly (readonly [string, string])[]): readonly string[] =>
    rows.length === 0 ? [] : [[`/* ${title} */`, ...rows.map(([label, value]) => `${label}${phrasing.colon}${value}`)].join('\n')]
  const blocks = [
    ...(content.terminal === undefined ? [] : [content.terminal.terminal.neofetch.art.join('\n')]),
    lead,
    ...section(team.title, [
      [site.name, team.owner],
      [team.agents.name, team.agents.work],
    ]),
    ...section(tech.title, techRows(content)),
    ...section(links.title, [
      [contactLabels.email, site.email],
      ...site.profiles.map((profile) => [profile.label, profile.href] as const),
      [footerLabels.source, sourceRepository],
      [LLMS_FILENAME, toAbsoluteUrl(home, LLMS_FILENAME)],
      // 其他已公開語言的同一份檔案，以語言標籤標示，英文版因此不會出現中文字。
      ...content.alternates
        .filter((other) => other.id !== content.locale.id)
        .map((other) => [
          `${HUMANS_FILENAME}${phrasing.parenthetical(other.hreflang)}`,
          toAbsoluteUrl(homeUrl(site, other), HUMANS_FILENAME),
        ] as const),
    ]),
    // 頁尾的簽名，放在最後，像 commit 訊息的結尾。
    site.footerNote.join('\n'),
  ]
  return `${blocks.join('\n\n')}\n`
}

/** 首頁 HTML 最上面的註解：幽靈、一句話與原始碼的網址。 */
export function renderSourceComment(content: SiteContent): string {
  const art = content.terminal?.terminal.neofetch.art ?? []
  const text = [...art, '', content.humans.sourceComment.lead, content.sourceRepository].join('\n')
  // 註解裡出現結尾記號或另一個開頭時，瀏覽器會提早結束註解；讓建置失敗，不默默改寫內容。
  if (/--!?>|<!--/.test(text)) throw new Error('HTML 註解的文字不能包含註解的開頭或結尾記號')
  return `<!--\n${text}\n-->`
}
