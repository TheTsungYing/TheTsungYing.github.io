/**
 * 終端機的入口，隨頁面載入，只負責開啟：
 * - 頁面上帶 `data-term-open` 的按鈕：頁尾的 `>_`（SiteFooter）、首頁按鈕列下方的那一行（Horizon.astro）、
 *   各區塊標題上方的路徑（SectionPath）。HTML 裡是 `hidden` 或 `disabled`，這裡確認瀏覽器支援才顯示並啟用，
 *   停用 JS 或不支援 `<dialog>` 時不出現或不能按。帶 `data-term-command` 的按鈕會把那個指令預先填進輸入列，不替訪客送出。
 * - 按 `/` 或 `` ` ``：只在沒有按 Ctrl、Alt、Meta，焦點不在輸入欄位，也不在已展開的面板
 *   （`aria-expanded="true"` 的控制項與它 `aria-controls` 指向的區域）裡，而且沒有其他對話框開著時。
 *   Shift 不擋：有些鍵盤配置要按 Shift 才打得出 `/`。
 *   終端機停靠在畫面底部（`data-docked`）時，只要焦點不在能打字的欄位，就把焦點帶回它的輸入列；
 *   單選鈕、核取方塊與滑桿不能打字，不擋。
 *
 * 確認可以開啟之後，往瀏覽器的 console 印一次提示（頁尾的 `data-console`，內容見 consoleHint.ts）。
 *
 * 終端機本體（terminal.ts 與它的樣式）在第一次開啟時才下載，文字只下載頁面語言的那一份。
 */
import type { TerminalText } from './terminal'

type Terminal = readonly [typeof import('./terminal'), TerminalText]

/** 頁面語言的終端機文字。與本體同時下載，不等本體載入後才開始。 */
const loadText = (): Promise<TerminalText> =>
  document.documentElement.lang === 'en'
    ? import('../../data/en/terminal').then(({ terminal }) => terminal)
    : import('../../data/terminal').then(({ terminal }) => terminal)

const KEYS = new Set(['/', '`'])

function occupied(active: Element | null): boolean {
  if (document.querySelector('dialog[open]:not([data-docked]), [aria-modal="true"]')) return true
  if (!(active instanceof HTMLElement) || active === document.body) return false
  const docked = document.querySelector('dialog[data-docked]')
  const inputs = docked ? 'input:not([type="radio"], [type="checkbox"], [type="range"])' : 'input'
  if (active.isContentEditable || active.closest(`${inputs}, textarea, select`)) return true
  if (docked) return false
  for (const control of document.querySelectorAll('[aria-expanded="true"][aria-controls]')) {
    if (control === active) return true
    const ids = control.getAttribute('aria-controls')?.split(/\s+/) ?? []
    if (ids.some((id) => document.getElementById(id)?.contains(active))) return true
  }
  return false
}

export function startTerminal() {
  if (typeof HTMLDialogElement !== 'function' || !('showModal' in HTMLDialogElement.prototype)) return
  // 頁面沒有終端機按鈕時不註冊任何東西，快速鍵也不啟用。
  const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-term-open]')
  if (!buttons.length) return
  let loading: Promise<Terminal> | undefined

  const open = (opener: Element | null, command?: string) => {
    loading ??= Promise.all([import('./terminal'), loadText()])
    loading
      .then(([{ openTerminal }, text]) => openTerminal(opener, text, command))
      .catch((error: unknown) => {
        // 下載失敗時下次再試，頁面其他部分不受影響。
        loading = undefined
        console.warn('無法開啟終端機', error)
      })
  }

  for (const button of buttons) {
    button.hidden = false
    button.disabled = false
    button.addEventListener('click', () => open(button, button.dataset.termCommand))
  }

  document.addEventListener('keydown', (event) => {
    if (!KEYS.has(event.key) || event.defaultPrevented || event.repeat || event.isComposing) return
    if (event.ctrlKey || event.altKey || event.metaKey) return
    if (occupied(document.activeElement)) return
    event.preventDefault()
    open(document.activeElement)
  })

  // 直接解析而不用 text.ts 的 readText()：那個模組在另一個檔案，會讓首次載入多一個請求。
  const hint = document.querySelector<HTMLElement>('[data-console]')?.dataset.console
  if (hint) console.log(...(JSON.parse(hint) as string[]))
}
