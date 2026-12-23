/**
 * 瀏覽器 console 訊息的格式：幾行一般文字，接著是「兩格縮排、上色的狀態字、兩格空白、說明」的測試結果。
 *
 * 建置時由 consoleHint.ts（首頁載入時的提示）與 404.astro 使用，瀏覽器端由 terminal.ts（之後逐行追加的紀錄）使用；
 * 顏色與格式只寫在這裡。只有第一次開啟才下載的終端機模組在瀏覽器端匯入它，首次載入的 JS 不含這個檔案。
 */

/**
 * 一般文字不帶樣式，沿用 console 自己的字型（等寬）與文字色。DevTools 會把帶樣式的一段當成不可拆開的方塊，
 * 面板窄的時候整段掉到下一行，與前面的 PASS、SKIP 分開；不帶樣式才會照一般文字換行。
 */
const PLAIN = ''
/**
 * 狀態字的樣式。DevTools 的主題與頁面無關，頁面也讀不到，所以交給 DevTools 自己以 `light-dark()` 選擇；
 * 不認得這個寫法的瀏覽器會忽略顏色，以預設文字色顯示。
 */
const TONES = {
  pass: 'color:light-dark(#188038,#5bb974)',
  warn: 'color:light-dark(#a15c00,#fbbc04)',
  fail: 'color:light-dark(#c5221f,#f28b82)',
} as const

export type ConsoleTone = keyof typeof TONES

export interface ConsoleResult {
  readonly tone: ConsoleTone
  /** 狀態字，例如 PASS。 */
  readonly status: string
  readonly text: string
}

/** `%` 在樣板裡是格式符號，文字裡的要重複一次才會原樣印出。 */
const escape = (text: string) => text.replaceAll('%', '%%')

/** 組成 `console.log` 的參數：樣板，接著是每個 `%c` 的樣式。 */
export function consoleArgs(head: readonly string[], results: readonly ConsoleResult[]): readonly string[] {
  const template = [
    ...head.map(escape),
    ...results.map(({ status, text }) => `  %c${escape(status)}%c  ${escape(text)}`),
  ].join('\n')
  return [template, ...results.flatMap(({ tone }) => [TONES[tone], PLAIN])]
}
