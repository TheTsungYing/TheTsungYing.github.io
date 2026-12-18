/** 複製後的回饋文字停留的時間，之後按鈕回到原本的文字。 */
const FEEDBACK_MS = 1500

/**
 * 完整專案細節裡的單行安裝指令（ProjectCard 的 `[data-install]`）：按下按鈕把指令複製到剪貼簿。
 *
 * 按鈕在 HTML 裡預設隱藏；只有在安全環境（HTTPS 或 localhost）且瀏覽器提供 Clipboard API 時才顯示，
 * 停用 JS 或剪貼簿不可用時只留下可選取的指令文字。複製成功時按鈕文字改為「已複製」，
 * 寫入失敗（例如權限被拒）時改為「請手動複製」並選取指令，同樣的文字也寫進 role="status" 讓螢幕閱讀器讀出；
 * 約 1.5 秒後復原。
 */
export function startInstallCopy(root: HTMLElement) {
  if (!window.isSecureContext || typeof navigator.clipboard?.writeText !== 'function') return
  for (const box of root.querySelectorAll<HTMLElement>('[data-install]')) {
    const command = box.querySelector('code')
    const button = box.querySelector('button')
    const status = box.querySelector('[role="status"]')
    if (!command || !button || !status) continue
    const idle = button.textContent ?? ''
    let timer = 0
    button.hidden = false
    button.addEventListener('click', async () => {
      window.clearTimeout(timer)
      // 先清空再寫入，連按兩次時第二次的回饋也會被讀出。
      status.textContent = ''
      let feedback = button.dataset.copied ?? ''
      try {
        await navigator.clipboard.writeText(command.textContent ?? '')
      } catch {
        feedback = button.dataset.failed ?? ''
        getSelection()?.selectAllChildren(command)
      }
      button.textContent = feedback
      requestAnimationFrame(() => (status.textContent = feedback))
      timer = window.setTimeout(() => {
        button.textContent = idle
        status.textContent = ''
      }, FEEDBACK_MS)
    })
  }
}
