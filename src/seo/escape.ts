/**
 * SEO 輸出共用的跳脫與網址工具。
 *
 * 全部是純函式，不依賴 Node 或瀏覽器 API，可在 SSR 建置中直接使用。
 */

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const XML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

/** 跳脫 HTML 屬性值與文字內容中的 `&`、`<`、`>`、`"`、`'`。 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)
}

/** 跳脫 XML 文字內容與屬性值中的五個預定義實體字元。 */
export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => XML_ESCAPES[char] ?? char)
}

/**
 * 將值序列化為可安全嵌入 `<script type="application/ld+json">` 的 JSON。
 *
 * 小於符號轉為 JSON 的 Unicode 跳脫序列（U+003C），避免內容中的 `</script>` 或 `<!--` 提前結束標籤；
 * U+2028、U+2029 一併轉義，避免舊版 JavaScript 解析器視為換行。
 * 轉義後的字串仍可由 `JSON.parse` 還原為原值。
 */
export function serializeJsonForScript(value: unknown): string {
  const json = JSON.stringify(value)
  if (json === undefined) {
    throw new TypeError('無法序列化為 JSON 的值')
  }
  return json
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

/**
 * 以網站正式網址為基準組出絕對網址，確保接合處只有一個斜線。
 * 已是 `http://` 或 `https://` 開頭的值原樣回傳。
 */
export function toAbsoluteUrl(baseUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path
  }
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

/** 行內會被 Markdown（CommonMark 與 GFM）解讀的 ASCII 標點：反斜線、程式碼、強調、連結、自動連結與 HTML、刪除線、字元實體。 */
const MARKDOWN_INLINE = /[\\`*_[\]<>~&]/g

/** 放在行首時會變成標題、清單、引言或分隔線的開頭。`*`、`>` 已由行內跳脫處理。 */
const MARKDOWN_LINE_START = /^(?:#|[-+=]|\d+[.)])/

/**
 * 確認資料文字可以放進一行 Markdown：不含換行，前後沒有空白。
 * 不符合時丟出錯誤讓建置失敗，不在輸出時默默改寫內容。
 */
function assertSingleLine(value: string): void {
  if (/[\r\n]/.test(value) || value !== value.trim()) {
    throw new Error(`Markdown 輸出的資料文字必須是單行且前後沒有空白：${JSON.stringify(value)}`)
  }
}

/** 跳脫行內文字中的 Markdown 標點，輸出後顯示的文字與原文相同。 */
export function escapeMarkdown(value: string): string {
  assertSingleLine(value)
  return value.replace(MARKDOWN_INLINE, (char) => `\\${char}`)
}

/** 跳脫位於行首（段落、清單項目的開頭）的文字：除了行內標點，也避免被當成標題、清單或分隔線。 */
export function escapeMarkdownLine(value: string): string {
  const escaped = escapeMarkdown(value)
  const start = MARKDOWN_LINE_START.exec(escaped)
  if (start === null) {
    return escaped
  }
  const marker = start[0]
  // 數字清單只跳脫數字後的標點，其餘跳脫第一個字元。
  return /^\d/.test(marker)
    ? `${marker.slice(0, -1)}\\${marker.slice(-1)}${escaped.slice(marker.length)}`
    : `\\${escaped}`
}

/**
 * 跳脫標題文字：除了行內標點，結尾若是「空白加上 #」，CommonMark 會當成標題的收尾記號而拿掉，
 * 因此跳脫那一串的第一個 `#`。
 */
export function escapeMarkdownHeading(value: string): string {
  return escapeMarkdown(value).replace(/(^|\s)(#+)$/, '$1\\$2')
}

/** 以行內程式碼標記原文：外圍的反引號比內容裡最長的連續反引號多一個，內容原樣保留。 */
export function markdownCodeSpan(value: string): string {
  assertSingleLine(value)
  const longest = Math.max(0, ...Array.from(value.matchAll(/`+/g), (match) => match[0].length))
  const fence = '`'.repeat(longest + 1)
  const pad = value.startsWith('`') || value.endsWith('`') ? ' ' : ''
  return `${fence}${pad}${value}${pad}${fence}`
}

/**
 * Markdown 連結：`[文字](網址)`。網址只接受 https 與 mailto，括號以百分比編碼表示（指向同一個位置）；
 * 像字元實體的 `&名稱;` 前加反斜線，避免被解碼成其他字元。
 * 含空白、角括號或反斜線（連結目的地裡的反斜線會被當成跳脫字元）時丟出錯誤。
 */
export function markdownLink(label: string, href: string): string {
  if (!/^(?:https:\/\/|mailto:)/.test(href) || /[\s<>\\]/.test(href)) {
    throw new Error(`Markdown 連結的網址必須是不含空白、角括號與反斜線的 https 或 mailto 網址：${href}`)
  }
  const destination = href
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/&(?=#?[0-9A-Za-z]+;)/g, '\\&')
  return `[${escapeMarkdown(label)}](${destination})`
}
