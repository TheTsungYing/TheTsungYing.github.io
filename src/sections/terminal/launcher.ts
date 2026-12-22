/**
 * 隱藏的終端機的入口，隨頁面載入，只負責開啟：
 * - 頁尾的 `>_` 按鈕（SiteFooter 的 `.ending-term`）。HTML 裡是 `hidden`，這裡確認瀏覽器支援才顯示，
 *   停用 JS 或不支援 `<dialog>` 時不出現。
 * - 按 `/` 或 `` ` ``：只在沒有按 Ctrl、Alt、Meta，焦點不在輸入欄位，也不在已展開的面板
 *   （`aria-expanded="true"` 的控制項與它 `aria-controls` 指向的區域）裡，而且沒有其他對話框開著時。
 *   Shift 不擋：有些鍵盤配置要按 Shift 才打得出 `/`。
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
  if (document.querySelector('dialog[open], [aria-modal="true"]')) return true
  if (!(active instanceof HTMLElement) || active === document.body) return false
  if (active.isContentEditable || active.closest('input, textarea, select')) return true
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
  const button = document.querySelector<HTMLButtonElement>('.ending-term')
  if (!button) return
  let loading: Promise<Terminal> | undefined

  const open = (opener: Element | null) => {
    loading ??= Promise.all([import('./terminal'), loadText()])
    loading
      .then(([{ openTerminal }, text]) => openTerminal(opener, text))
      .catch((error: unknown) => {
        // 下載失敗時下次再試，頁面其他部分不受影響。
        loading = undefined
        console.warn('無法開啟終端機', error)
      })
  }

  button.hidden = false
  button.addEventListener('click', () => open(button))

  document.addEventListener('keydown', (event) => {
    if (!KEYS.has(event.key) || event.defaultPrevented || event.repeat || event.isComposing) return
    if (event.ctrlKey || event.altKey || event.metaKey) return
    if (occupied(document.activeElement)) return
    event.preventDefault()
    open(document.activeElement)
  })
}
