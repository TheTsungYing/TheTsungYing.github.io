/** 幽靈先飄起來多久之後才開始捲回頁首：讓訪客看到幽靈動身，又不讓點擊顯得遲鈍。 */
const LEAD_MS = 220

/**
 * 頁尾的回到頁首（SiteFooter 的 `.ending-up`）：點擊時幽靈往上飄走（footer.css 的 data-leaving，
 * 播放時間 --motion-leave），LEAD_MS 之後再以同一個連結回到 #main，網址、焦點起點與捲動都沿用瀏覽器原生的頁內連結。
 * 幽靈停在看不見的位置，直到頁尾離開畫面才回到原位，再捲到頁尾時已經回來。
 *
 * 偏好減少動態效果、按著修飾鍵或不是主要按鍵時不攔截，直接回到頂端；停用 JS 時本來就是一般的連結。
 */
export function startBackToTop() {
  const link = document.querySelector<HTMLAnchorElement>('.ending-up')
  if (!link || typeof IntersectionObserver !== 'function') return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let passing = false
  let leaving = false
  let inView = false

  const settle = () => {
    if (!leaving || inView) return
    leaving = false
    delete link.dataset.leaving
  }
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    settle()
  }).observe(link)

  link.addEventListener('click', (event) => {
    if (passing || reduced.matches) return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (leaving) return
    leaving = true
    link.dataset.leaving = ''
    window.setTimeout(() => {
      passing = true
      link.click()
      passing = false
      // 捲動被打斷、頁尾仍在畫面內時，幽靈在飄走播完後回到原位，不會一直消失。
      window.setTimeout(() => {
        if (!inView) return
        leaving = false
        delete link.dataset.leaving
      }, 1600)
    }, LEAD_MS)
  })
}
