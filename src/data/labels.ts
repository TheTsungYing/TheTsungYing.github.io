/**
 * 原本寫死在元件裡的區塊標題、小節標題與欄位標籤。頁面元件、隱藏終端機與 `/llms.txt`
 * （src/seo/llms.ts）共用這一份，三處的用字因此一定相同。只放標題與標籤，不放句子。
 *
 * 瀏覽器端一開始就載入的程式不匯入這個檔案；只有建置時渲染的元件與第一次開啟才載入的終端機用到它。
 */

/** 首頁以下有大標題的區塊中，標題沒有其他來源的兩個（「主要專案」見 exhibits.ts 的 `collection.title`，「開發方式」見 `site.approach.title`）。 */
export const sectionTitles = {
  capabilities: '我負責的工作',
  more: '其他專案',
} as const

/** 主要專案卡片的小節標題，以及決定旁出處連結的文字。 */
export const projectLabels = {
  decisions: '我做的決定',
  source: '出處',
  facts: '可查證的事實',
  caveats: '範圍與限制',
  credits: '建立於',
  stack: '使用技術',
  links: '連結',
  license: '授權',
} as const

/** 「我負責的工作」每一項底下佐證專案清單的標籤。 */
export const capabilityLabels = {
  evidence: '佐證專案',
} as const

/** 頁尾「最後更新」一行：標籤，以及提交連結的 aria-label（`{commit}` 換成七碼短代碼）。 */
export const buildInfoLabels = {
  updated: '最後更新',
  viewCommit: '在 GitHub 檢視提交 {commit}',
} as const

/** 聯絡方式：`/llms.txt` 的小節標題、信箱的標籤（頁尾連結文字與終端機 `contact`），以及信箱連結的 aria-label（`{name}` 換成 `site.name`）。 */
export const contactLabels = {
  title: '聯絡方式',
  email: 'Email',
  mailTo: '寄信給 {name}',
} as const

/** 頁首：跳到主要內容的連結文字，以及頁內導覽列的無障礙名稱。 */
export const headerLabels = {
  skipToContent: '跳到主要內容',
  nav: '頁內導覽',
} as const

/** 頁尾：個人頁面清單的無障礙名稱、本站原始碼的連結文字，以及回到頁首連結的無障礙名稱。 */
export const footerLabels = {
  profiles: '頁尾個人頁面',
  source: '本站原始碼',
  backToTop: '回到頁首',
} as const
