/**
 * 捲動進場：項目明確進到畫面內才以固定時間播完；完全離開畫面後重設，再進來時重播。
 * 不依賴 scroll-driven animations，各瀏覽器相同。
 *
 * 標記（建置時寫在區塊元件上）：
 * - `data-reveal`：一組項目。值含 `pen` 時，區塊進到畫面內時有一條細線描過上緣的分隔線。
 * - `data-reveal-item`：組內的項目。組本身帶有這個標記時，整組是一個項目；
 *   組內沒有標記時取組的直接子元素；沒有子元素時是組本身。
 *
 * 狀態（只在瀏覽器端寫入，樣式在 `src/styles/motion.css`）：
 * - 項目的 `data-reveal-item`：`hold` 等待、`queued` 排入同一批、`run` 播放、`rest` 完成。
 * - 帶 `pen` 的組的 `data-pen`：`hold`、`run`、`rest`。
 * - html 帶 `.motion-replay`。
 *
 * 內容可見優先：確定動畫會執行（螢幕、未偏好減少動態效果、支援 IntersectionObserver 與 Web Animations）
 * 才把項目設為等待。
 */

/** 會被一筆一筆描繪的細線圖示；虛線本來就是斷開的，不描繪，只隨項目淡入。 */
const PLOTTED = ':is(.project-mark, .side-mark, .cap-icon, .cap-base)'
const GEOMETRY = ':is(path, rect, circle, ellipse, line, polyline, polygon):not([stroke-dasharray])'
function itemsOf(root: HTMLElement): HTMLElement[] {
  if (root.hasAttribute('data-reveal-item')) return [root]
  const marked = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal-item]')).filter(
    (item) => item.parentElement?.closest('[data-reveal]') === root && !item.hasAttribute('data-reveal'),
  )
  if (marked.length) return marked
  const children = Array.from(root.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute('data-reveal'),
  )
  return children.length ? children : [root]
}

/**
 * 線段描繪時虛線所用的長度。一般線段的虛線以 SVG 自己的座標計算，取 getTotalLength()。
 * vector-effect: non-scaling-stroke 的線段，虛線改以畫面上的長度計算，pathLength 在這種情況下不能用
 * （虛線只蓋住一部分，畫到一半就停住）：等比縮放的圖示乘上縮放倍率；連線圖的 viewBox 被拉伸成非等比，
 * 沿線取點換算到畫面座標後加總。最後多留一點，取點的誤差不會讓線尾在結束時才突然補上。
 */
function plotLength(line: SVGGeometryElement) {
  const total = line.getTotalLength()
  // 到最外層 svg 的座標換算，不含 HTML 祖先的 CSS transform（隨捲動縮放中的項目量起來才不會變短）。
  const matrix = line.getCTM()
  if (!matrix || getComputedStyle(line).vectorEffect !== 'non-scaling-stroke') return total
  const { a, b, c, d } = matrix
  const scaleX = Math.hypot(a, b)
  const scaleY = Math.hypot(c, d)
  if (Math.abs(scaleX - scaleY) < 1e-3 * scaleX && Math.abs(a * c + b * d) < 1e-3 * scaleX * scaleY) {
    return total * scaleX
  }
  const steps = 96
  let length = 0
  let previous: DOMPoint | undefined
  for (let step = 0; step <= steps; step++) {
    const point = line.getPointAtLength((total * step) / steps).matrixTransform(matrix)
    if (previous) length += Math.hypot(point.x - previous.x, point.y - previous.y)
    previous = point
  }
  return length * 1.04
}

/**
 * 為項目內的線條寫入描繪用的虛線與起始位移。虛線段等於整條線長、間隔兩倍線長；位移從「線長 + 2」歸零，
 * 線從起點畫到終點，每一筆同時畫完。多出的 2 讓圓頭線端在起點之前不會露出。
 * 寫成單純的長度：calc() 與 0 之間無法補間，會在中途直接跳到完成。
 */
function preparePlot(item: Element) {
  for (const line of item.querySelectorAll<SVGGeometryElement>(`${PLOTTED} ${GEOMETRY}`)) {
    const length = plotLength(line)
    line.style.setProperty('--plot-dash', `${length.toFixed(2)}px ${(length * 2).toFixed(2)}px`)
    line.style.setProperty('--plot-from', `${(length + 2).toFixed(2)}px`)
    line.dataset.plot = ''
  }
}

/** 頁面載入並完成網址錨點的定位後才啟用平滑捲動，深連結開啟時直接到達。 */
export function startSmoothScroll() {
  const enable = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.documentElement.classList.add('smooth-scroll')),
    )
  if (document.readyState === 'complete') enable()
  else window.addEventListener('load', enable, { once: true })
}

/** 自己播完的進場：項目進入畫面中段（上下各扣兩成）時開始。 */
const BAND = '-20% 0px -20% 0px'
/**
 * 判斷「完全離開畫面」時，畫面上下各多算的距離：大於進場時的位移，剛露出一點的項目開始播放時
 * 往下偏移也不會被當成離開而重設。
 */
const LEAVE_MARGIN = '64px 0px'
/** 停止捲動這麼久之後，畫面上還沒觸發的項目也開始播放（例如一次跳到只露出一部分的位置）。 */
const SETTLE_DELAY = 200
/** 同一批開始的項目最多錯開幾個位置。 */
const MAX_BATCH_STAGGER = 4

/**
 * 預設的進場：項目明確進到畫面內才以固定時間播完，完全離開畫面後重設，再進來時重播。
 *
 * - 開始：項目與畫面中段（上下各扣兩成）相交，也就是往下捲時上緣越過畫面高度八成的位置、
 *   往上捲時下緣越過畫面高度兩成的位置。同一刻開始的項目依文件順序錯開。
 * - 停止捲動 SETTLE_DELAY 之後，畫面上還在等待的項目也開始，跳到頁尾或只露出一部分時不會一直透明。
 * - 重設：項目完全離開畫面（往上或往下）才回到等待，還在畫面內時不重設、不重播。
 * - 播完後移除動畫（`rest`），之後聚焦、展開或樣式改變都不會再播一次；鍵盤聚焦時直接到最終狀態。
 * - 區塊上緣的金線跟著區塊本身以同樣的規則觸發與重設。
 */
function startReplay() {
  if (typeof IntersectionObserver !== 'function' || typeof document.getAnimations !== 'function') return
  const seen = new Set<HTMLElement>()
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    .flatMap(itemsOf)
    .filter((item) => !seen.has(item) && seen.add(item))
  const pens = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal~='pen']"))
  if (!items.length) return

  const generation = new WeakMap<HTMLElement, number>()
  const visible = new Set<HTMLElement>()
  let batch: HTMLElement[] = []

  function settleLater(element: HTMLElement, key: 'revealItem' | 'pen') {
    const ticket = (generation.get(element) ?? 0) + 1
    generation.set(element, ticket)
    const running = element
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName.startsWith('reveal-') &&
          (animation.animationName === 'reveal-pen') === (key === 'pen'),
      )
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
      if (generation.get(element) === ticket && element.dataset[key] === 'run') element.dataset[key] = 'rest'
    })
  }

  function flush() {
    const started = batch.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    batch = []
    started.forEach((item, index) => {
      item.style.setProperty('--reveal-k', String(Math.min(index, MAX_BATCH_STAGGER)))
      preparePlot(item)
      item.dataset.revealItem = 'run'
    })
    for (const item of started) settleLater(item, 'revealItem')
  }

  function start(element: HTMLElement) {
    if (element.dataset.revealItem === 'hold') {
      if (!batch.length) queueMicrotask(flush)
      element.dataset.revealItem = 'queued'
      batch.push(element)
    } else if (element.dataset.pen === 'hold') {
      element.dataset.pen = 'run'
      settleLater(element, 'pen')
    }
  }

  function reset(element: HTMLElement) {
    generation.set(element, (generation.get(element) ?? 0) + 1)
    if (element.dataset.pen) element.dataset.pen = 'hold'
    if (!element.dataset.revealItem) return
    element.dataset.revealItem = 'hold'
    for (const line of element.querySelectorAll<SVGElement>('[data-plot]')) {
      line.style.removeProperty('--plot-dash')
      line.style.removeProperty('--plot-from')
      delete line.dataset.plot
    }
  }

  const band = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) start(entry.target as HTMLElement)
    },
    { rootMargin: BAND },
  )
  let timer = 0
  const settleVisible = () => {
    timer = 0
    const height = window.innerHeight
    for (const element of visible) {
      const { top, bottom } = element.getBoundingClientRect()
      if (top < height && bottom > 0) start(element)
    }
  }
  const settleSoon = () => {
    clearTimeout(timer)
    timer = window.setTimeout(settleVisible, SETTLE_DELAY)
  }
  const screen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const element = entry.target as HTMLElement
      if (entry.isIntersecting) {
        visible.add(element)
        // 交會的回報可能在最後一次捲動之後才到；重新計時，停下來後一樣會開始。
        settleSoon()
      } else {
        visible.delete(element)
        reset(element)
      }
    }
  }, { rootMargin: LEAVE_MARGIN })

  window.addEventListener('scroll', settleSoon, { passive: true })
  // 鍵盤聚焦到還在等待或正在播放的項目時，直接到最終狀態。
  document.addEventListener('focusin', (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-reveal-item]') : null
    if (!item || item.dataset.revealItem === 'rest') return
    generation.set(item, (generation.get(item) ?? 0) + 1)
    item.dataset.revealItem = 'rest'
  })

  for (const item of items) item.dataset.revealItem = 'hold'
  for (const pen of pens) pen.dataset.pen = 'hold'
  for (const element of [...items, ...pens]) {
    band.observe(element)
    screen.observe(element)
  }
  settleSoon()
  // 所有狀態都設好之後才啟用隱藏規則，同一個工作內完成，不會閃爍。
  document.documentElement.classList.add('motion-replay')
}

/** 啟動捲動進場。偏好減少動態效果或非螢幕媒體時不啟動，內容直接顯示。 */
export function startMotion() {
  if (!matchMedia('screen and (prefers-reduced-motion: no-preference)').matches) return
  startReplay()
}
