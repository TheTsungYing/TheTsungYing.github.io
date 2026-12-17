/**
 * 多個元件共用的 Tailwind class 組合。
 *
 * 只收錄在兩個以上元件重複出現的組合；單一元件專用的樣式直接寫在元件上。
 * 字串必須是完整的 class 名稱（不可動態組字），Tailwind 才掃描得到。
 */

/** 內容欄：置中、最大寬度與左右留白。 */
export const container = 'mx-auto w-full max-w-content px-4 md:px-8'

/** 頁面區塊：上下留白與分隔線。 */
export const section = 'border-b border-line py-12'

/** 卡片外框；最後一個子元素不留下方間距。 */
export const card = 'min-w-0 rounded-md border border-line bg-surface p-6 [&>:last-child]:mb-0'

/** 一般連結：底線、長網址可斷行。 */
export const link =
  'text-link underline underline-offset-[0.2em] wrap-anywhere hover:text-link-hover'

/**
 * 首頁以下各區塊的大標題（h2）：像素字，不含外距。內容以 SplitText 拆成逐字，文字以 pixelText() 檢查子集沒有缺字。
 * 字級在 767px 以下 36px、768 到 1279px 48px、1280px 以上 60px，依顯示縮放換算的規則在 global.css 的 pixel-text。
 * 是定位容器：標題上方的路徑（SectionPath）以它為基準放進上方的留白。
 */
export const displayTitle =
  'relative pixel-text leading-[1.2] text-fg [--pixel-size:36px] md:[--pixel-size:48px] xl:[--pixel-size:60px]'

/** 區塊標題（h2）的字級，不含外距。 */
export const heading2 = 'text-2xl font-bold leading-tight'

/** 卡片或小節標題（h3）的字級，不含外距。 */
export const heading3 = 'text-xl font-bold leading-tight'

/** 卡片內小節標題（h4）的字級，不含外距。 */
export const heading4 = 'text-base font-bold leading-tight'

/** 有項目符號的清單。 */
export const bulletList = 'mb-4 list-disc space-y-2 pl-6'

/** 橫向排列、可換行的連結清單，不含外距。 */
export const inlineList = 'flex flex-wrap gap-x-4 gap-y-2'

/** 次要說明文字（標籤名稱、階段、註記）。 */
export const metaText = 'text-sm text-muted'

/** 技術標籤。 */
export const tag = 'rounded-sm border border-line bg-tag px-2 font-mono text-xs text-tag-fg wrap-anywhere'
