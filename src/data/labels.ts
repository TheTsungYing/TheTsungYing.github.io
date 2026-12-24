/**
 * 原本寫死在元件裡的區塊標題、小節標題與欄位標籤。頁面元件、隱藏終端機與 `/llms.txt`
 * （src/seo/llms.ts）共用這一份，三處的用字因此一定相同。只放標題與標籤，不放句子。
 *
 * 瀏覽器端一開始就載入的程式不匯入這個檔案；只有建置時渲染的元件與第一次開啟才載入的終端機用到它。
 */

/**
 * 標題沒有其他來源的兩個區塊（「主要專案」見 exhibits.ts 的 `collection.title`，「開發方式」見 `site.approach.title`）。
 * `more` 只用在 `/llms.txt`；頁面上的其他專案是主要專案末尾的一行，開頭的標籤見 `projectLabels.other`。
 */
export const sectionTitles = {
  capabilities: '我負責的工作',
  more: '其他專案',
} as const

/** 主要專案卡片的小節標題、決定旁出處連結的文字，以及主要專案末尾列出其他專案那一行的標籤。 */
export const projectLabels = {
  decisions: '我做的決定',
  source: '出處',
  facts: '可查證的事實',
  caveats: '範圍與限制',
  credits: '建立於',
  stack: '使用技術',
  links: '連結',
  license: '授權',
  other: '其他',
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

/** 聯絡方式：頁首導覽列的連結文字、`/llms.txt` 的小節標題、信箱的標籤（頁尾連結文字與終端機 `contact`），以及信箱連結的 aria-label（`{name}` 換成 `site.name`）。 */
export const contactLabels = {
  nav: '聯絡',
  title: '聯絡方式',
  email: 'Email',
  mailTo: '寄信給 {name}',
} as const

/** 頁首：跳到主要內容的連結文字，以及頁內導覽列與語言切換的無障礙名稱。 */
export const headerLabels = {
  skipToContent: '跳到主要內容',
  nav: '頁內導覽',
  languages: '語言',
} as const

/** 頁尾：個人頁面清單的無障礙名稱、本站原始碼的連結文字，以及回到頁首連結的無障礙名稱。 */
export const footerLabels = {
  profiles: '頁尾個人頁面',
  source: '本站原始碼',
  backToTop: '回到頁首',
} as const

/** 「我負責的工作」底部的技術標籤區：標題與說明。 */
export const techLabels = {
  title: '專案使用的技術',
  note: '依使用的專案數量排列，描述專案內容，不代表個人熟練程度。',
} as const

/** 首頁主視覺：幽靈圖的替代文字。 */
export const heroLabels = {
  ghostAlt: '揮手打招呼的白色幽靈',
} as const

/**
 * 組字用的連接詞與標點：把名稱與標籤組成可獨立理解的無障礙名稱、清單與欄位。
 * 頁面元件、`/llms.txt`（src/seo/llms.ts）與終端機共用；其他語言提供同樣的鍵。
 */
export const phrasing = {
  /** 「TsungYing 的 GitHub」：個人連結與專案連結的無障礙名稱。 */
  ownedLink: (owner: string, label: string) => `${owner} 的 ${label}`,
  /** 專案連結清單的無障礙名稱。 */
  projectLinks: (name: string) => `${name} 的連結`,
  /** 決定旁出處連結的無障礙名稱：決定的標題加上「出處」。 */
  decisionSource: (title: string, source: string) => `「${title}」的${source}`,
  /** 專案技術標籤清單的無障礙名稱：專案名稱加上「使用技術」。 */
  projectStack: (name: string, label: string) => `${name} ${label}`,
  /** 展示裡範例連結的無障礙名稱：連結文字後面以括號附上範例的標題。 */
  sampleLink: (label: string, title: string) => `${label}（${title}）`,
  /** 括號附註，例如流程步驟的標示。 */
  parenthetical: (text: string) => `（${text}）`,
  /** 標籤或名稱與後面內容之間的冒號，例如「建立於」清單的出處與說明之間。 */
  colon: '：',
  /** 並列名稱之間的分隔，例如技術清單。 */
  listSeparator: '、',
  /** 同一句裡並列的標示之間的分隔，例如流程步驟的「我，等我核准」。 */
  tagSeparator: '，',
  /** 專案細節底部「我在意的」各項之間的分隔。 */
  pillarSeparator: '／',
  /** 頁面標題裡名字與職稱之間的分隔。 */
  titleSeparator: '｜',
  /** 句子可以換行的位置（`Clauses` 元件）：中文在全形逗號之後。 */
  clauseBreak: /(?<=，)/u,
} as const
