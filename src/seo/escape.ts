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
