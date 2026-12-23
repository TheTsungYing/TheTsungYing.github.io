/**
 * 給看原始碼的人的文字：首頁 HTML 最上面的註解，以及 `/humans.txt`（src/seo/humans.ts）。
 * 英文版在 en/humans.ts。名稱、網址、聯絡方式與網站的技術都沿用既有的資料，不在這裡另外維護。
 */

/** 首頁 HTML 最上面的註解：接在幽靈之後、原始碼網址之前的一句話。 */
export const sourceComment = {
  lead: '在看原始碼？完整的在這裡：',
} as const

export const humansTxt = {
  /** 與 `/llms.txt` 的分工。 */
  lead: 'llms.txt 是給 AI 讀的，這一份是給人讀的。',
  /** 誰做了什麼；每一行是名稱與工作。 */
  team: {
    title: '誰做了什麼',
    owner: '設計、定義規格、訂驗收條件、審查、發佈',
    agents: { name: 'Claude Code、Codex', work: '寫了這個網站大部分的程式' },
  },
  /** 內容取自終端機 `neofetch` 的同一份資料。 */
  tech: { title: '這個專案使用的技術' },
  links: { title: '去哪裡找' },
} as const
