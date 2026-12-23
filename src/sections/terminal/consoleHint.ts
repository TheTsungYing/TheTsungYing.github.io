/**
 * 頁面載入時印在瀏覽器 console 的一段：幽靈（與終端機 `neofetch` 同一份圖）加上一次測試輸出。
 *
 * 只在建置時執行：組成 `console.log` 的參數（樣板與每個 `%c` 的樣式），由 SiteFooter 以 JSON 寫進
 * `data-console`；瀏覽器端的 launcher.ts 確認終端機可用後原樣印出，不需要另外載入組字的程式。
 */
import type { SiteContent } from '../../data/content'

/**
 * 一般文字不帶樣式，沿用 console 自己的字型（等寬）與文字色。DevTools 會把帶樣式的一段當成不可拆開的方塊，
 * 面板窄的時候整段掉到下一行，與前面的 PASS、SKIP 分開；不帶樣式才會照一般文字換行。
 */
const PLAIN = ''
/**
 * DevTools 的主題與頁面無關，頁面也讀不到，所以交給 DevTools 自己以 `light-dark()` 選擇；
 * 不認得這個寫法的瀏覽器會忽略顏色，以預設文字色顯示。
 */
const PASS = 'color:light-dark(#188038,#5bb974)'
const SKIP = 'color:light-dark(#a15c00,#fbbc04)'

export function consoleHintArgs({ terminal, consoleHint }: NonNullable<SiteContent['terminal']>): readonly string[] {
  // `%` 在樣板裡是格式符號，文字裡的要重複一次才會原樣印出。
  const escape = (text: string) => text.replaceAll('%', '%%')
  const { command, pass, passed, skip, skipped } = consoleHint
  const results = [
    ...passed.map((text) => ({ status: pass, style: PASS, text })),
    { status: skip, style: SKIP, text: skipped },
  ]
  // 先空一行：DevTools 把來源連結放在第一行，面板窄的時候會吃掉那一行開頭的空白，幽靈的頭頂就歪了。
  const template = [
    '',
    ...[...terminal.neofetch.art, '', command].map(escape),
    ...results.map(({ status, text }) => `  %c${escape(status)}%c  ${escape(text)}`),
  ].join('\n')
  return [template, ...results.flatMap(({ style }) => [style, PLAIN])]
}
