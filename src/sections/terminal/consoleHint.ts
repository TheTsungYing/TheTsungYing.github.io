/**
 * 頁面載入時印在瀏覽器 console 的一段：幽靈（與終端機 `neofetch` 同一份圖）加上一次測試輸出。
 *
 * 只在建置時執行：組成 `console.log` 的參數（樣板與每個 `%c` 的樣式），由 SiteFooter 以 JSON 寫進
 * `data-console`；瀏覽器端的 launcher.ts 確認終端機可用後原樣印出，不需要另外載入組字的程式。
 * 之後訪客每做到一件事，由 terminal.ts 以同樣的格式（consoleLine.ts）往下多印一行。
 */
import type { SiteContent } from '../../data/content'
import { consoleArgs } from './consoleLine'

export function consoleHintArgs({ terminal, consoleHint }: NonNullable<SiteContent['terminal']>): readonly string[] {
  const { command, pass, passed, skip, skipped } = consoleHint
  return consoleArgs(
    // 先空一行：DevTools 把來源連結放在第一行，面板窄的時候會吃掉那一行開頭的空白，幽靈的頭頂就歪了。
    ['', ...terminal.neofetch.art, '', command],
    [
      ...passed.map((text) => ({ tone: 'pass', status: pass, text }) as const),
      { tone: 'warn', status: skip, text: skipped },
    ],
  )
}
