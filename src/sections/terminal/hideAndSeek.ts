/**
 * 找幽靈（終端機的 `ghost hide`）。terminal.ts 第一次用到時才動態載入這個模組與它的樣式。
 *
 * - 首頁第一屏與三個區塊各有一個固定的躲藏位置：區塊下緣與畫面左緣或右緣的夾角。每次隨機挑一處，不連續兩次挑到同一處。
 * - 幽靈是區塊裡最後一個按鈕，進鍵盤焦點順序；沒有在玩時頁面上沒有這些元素，找到或換地方時整組移除。
 * - 找到後在幽靈旁顯示一句話，同時寫進 role="status" 讓螢幕閱讀器讀到，停留固定時間後離開。
 *   觸控裝置上終端機這時是關著的，所以回應在頁面上。
 * - 動畫只動 transform 與 opacity，各在 400ms 內播完；偏好減少動態效果時直接出現與消失。
 * - 狀態只在這個模組裡，重新整理就結束。
 */
import styles from './hideAndSeek.css?inline'

/** 時間（毫秒）：探出頭、縮回去、對話框淡入，以及找到之後停留多久。 */
const TIME = { peek: 360, duck: 220, bubble: 160, stay: 4000 } as const

/** 每個區塊的躲藏位置在哪一側；兩側的下方都沒有文字與互動元件。 */
const SPOTS = [
  { section: 'horizon', side: 'left' },
  { section: 'projects', side: 'right' },
  { section: 'approach', side: 'left' },
  { section: 'capabilities', side: 'right' },
] as const

export interface SeekText {
  /** 躲著的幽靈（按鈕）的無障礙名稱。 */
  readonly label: string
  /** 找到時幽靈說的話。 */
  readonly found: string
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

/** 目前躲著的幽靈；找到之後就不算了。 */
let current: { readonly section: string; readonly leave: () => void } | undefined
/** 上一次躲的區塊，找到之後仍然記著。 */
let last: string | undefined
let styled = false

/** 幽靈躲在哪一個區塊（區塊的 id）；沒有在玩時是 undefined。 */
export const hidingIn = () => current?.section

/** 讓幽靈躲到頁面上；已經躲著時換一個地方。`onFound` 在被找到時呼叫一次。 */
export function hide(text: SeekText, onFound: () => void) {
  const spots = SPOTS.filter(({ section }) => section !== last && document.getElementById(section))
  const spot = spots[Math.floor(Math.random() * spots.length)]
  const section = spot && document.getElementById(spot.section)
  if (!section) return
  current?.leave()
  last = spot.section

  if (!styled) {
    styled = true
    const style = document.createElement('style')
    style.textContent = styles
    document.head.append(style)
  }

  // 用 span：#projects 底下直接的 div 有內容欄的寬度與內距（projects.css）。
  const root = document.createElement('span')
  root.className = 'seek'
  root.dataset.side = spot.side
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'seek-ghost'
  button.setAttribute('aria-label', text.label)
  const image = document.createElement('img')
  image.src = '/images/ghost-peek.webp'
  image.alt = ''
  image.width = 480
  image.height = 500
  image.draggable = false
  button.append(image)
  const status = document.createElement('span')
  status.className = 'seek-status'
  status.setAttribute('role', 'status')
  root.append(button, status)
  section.append(root)

  if (!reduced.matches) {
    image.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
      duration: TIME.peek,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    })
  }

  const leave = () => {
    if (reduced.matches) return root.remove()
    const timing = { duration: TIME.duck, easing: 'ease-in', fill: 'forwards' } as const
    image.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], timing)
    root.querySelector('.seek-bubble')?.animate([{ opacity: 1 }, { opacity: 0 }], timing)
    // 以計時器移除：分頁在背景時動畫不會前進。
    window.setTimeout(() => root.remove(), TIME.duck)
  }
  const self = { section: spot.section, leave }
  current = self

  button.addEventListener('click', () => {
    // 已經找到，或已經換地方躲、正在縮回去。
    if (current !== self) return
    current = undefined
    button.setAttribute('aria-disabled', 'true')
    status.textContent = text.found
    const bubble = document.createElement('span')
    bubble.className = 'seek-bubble'
    bubble.setAttribute('aria-hidden', 'true')
    bubble.textContent = text.found
    root.append(bubble)
    if (!reduced.matches) bubble.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TIME.bubble })
    window.setTimeout(leave, TIME.stay)
    onFound()
  })
}
