/**
 * 游標回應：專案展示的外框隨游標微微傾斜、主要按鈕與箭頭連結被游標吸過去一點、幽靈朝游標轉身。
 * 幽靈的上下漂浮是 CSS 動畫（motion.css），這裡只在幽靈進出畫面時開關。
 *
 * - 只在呼叫端傳入的媒體條件成立時執行（有滑鼠且未偏好減少動態效果）；條件改變時立即停用，
 *   所有元素回到原位，不留任何樣式。
 * - 每個元素的目標值隨游標改變；每次改變時從畫面上目前的值重新開始一段 --motion-follow，
 *   以 --ease-draft 緩動到位。位移寫在元素的 transform（進場與按下回饋用的是 translate，兩者可同時成立）。
 * - 只處理位於畫面內的元素。游標離開頁面或視窗失去焦點時緩動回原位；切換分頁或視窗大小改變時直接回到原位。
 * - 設計值在 global.css 的 @theme：--motion-follow、--motion-tilt*、--motion-magnet-*、--motion-ghost-*。
 */

/** 會傾斜的展示外框。 */
const TILT = '.exhibit'
/**
 * 傾斜時仍以外接矩形換算游標座標的畫面（水族箱的即時畫面）。游標在上面時外框回正，
 * 游標指到的位置與畫面裡的位置才一致。
 */
const FLAT_OVER = '.tank-stage canvas'
/** 被游標吸引的主要按鈕與箭頭連結：各專案的 GitHub 連結、進入互動水族箱、其他專案的連結、頁尾回到頁首。 */
const MAGNET = '.case-actions a, .enter-tank, .side-links a, .ending-up'
/** 漂浮並朝游標轉身的幽靈（在元件上標記 data-ghost）。 */
const GHOST = '[data-ghost]'

type Kind = 'tilt' | 'magnet' | 'ghost'

interface Mover {
  readonly element: HTMLElement
  readonly kind: Kind
  /** 畫面上目前的值，以及這一段緩動的起點與終點。 */
  current: number[]
  from: number[]
  to: number[]
  /** 這一段緩動開始的時間；-1 表示已經到位。 */
  start: number
}

interface Settings {
  follow: number
  ease: (progress: number) => number
  tilt: number
  tiltDepth: number
  reach: number
  pull: number
  turn: number
  lift: number
  ghostDepth: number
}

const REST = [0, 0]
const SAME = 0.01

const clamp = (value: number, limit = 1) => Math.max(-limit, Math.min(limit, value))

/** 由 cubic-bezier 的兩個控制點求出緩動函式（與 CSS 的計算方式相同：先由 x 解出參數，再求 y）。 */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const axis = (a: number, b: number) => (t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  const x = axis(x1, x2)
  const y = axis(y1, y2)
  const slope = (t: number) => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t
  return (progress: number) => {
    if (progress <= 0) return 0
    if (progress >= 1) return 1
    let t = progress
    for (let i = 0; i < 8; i++) {
      const error = x(t) - progress
      if (Math.abs(error) < 1e-5) break
      const d = slope(t)
      if (Math.abs(d) < 1e-6) break
      t -= error / d
    }
    // 牛頓法沒有收斂時改用二分法。
    if (t < 0 || t > 1 || Math.abs(x(t) - progress) > 1e-3) {
      let low = 0
      let high = 1
      t = progress
      for (let i = 0; i < 24; i++) {
        if (x(t) < progress) low = t
        else high = t
        t = (low + high) / 2
      }
    }
    return y(t)
  }
}

function readSettings(): Settings {
  const style = getComputedStyle(document.documentElement)
  const value = (name: string) => style.getPropertyValue(name).trim()
  const number = (name: string, fallback: number) => {
    const parsed = Number.parseFloat(value(name))
    return Number.isFinite(parsed) ? parsed : fallback
  }
  const time = (name: string, fallback: number) => {
    const raw = value(name)
    const parsed = Number.parseFloat(raw)
    if (!Number.isFinite(parsed)) return fallback
    return raw.endsWith('ms') ? parsed : raw.endsWith('s') ? parsed * 1000 : parsed
  }
  const curve = /cubic-bezier\(([^)]+)\)/.exec(value('--ease-draft'))?.[1].split(',').map(Number)
  const [x1, y1, x2, y2] = curve?.length === 4 && curve.every(Number.isFinite) ? curve : [0.16, 1, 0.3, 1]
  return {
    follow: time('--motion-follow', 520),
    ease: cubicBezier(x1, y1, x2, y2),
    tilt: number('--motion-tilt', 2),
    tiltDepth: number('--motion-tilt-depth', 1400),
    reach: number('--motion-magnet-reach', 24),
    pull: number('--motion-magnet-max', 6),
    turn: number('--motion-ghost-turn', 12),
    lift: number('--motion-ghost-lift', 7),
    ghostDepth: number('--motion-ghost-depth', 640),
  }
}

function transformOf(mover: Mover, settings: Settings) {
  const [a, b] = mover.current
  if (Math.abs(a) < SAME && Math.abs(b) < SAME) return ''
  const fixed = (n: number) => n.toFixed(3)
  switch (mover.kind) {
    case 'tilt':
      return `perspective(${settings.tiltDepth}px) rotateX(${fixed(a)}deg) rotateY(${fixed(b)}deg)`
    case 'magnet':
      return `translate(${fixed(a)}px, ${fixed(b)}px)`
    case 'ghost':
      return `perspective(${settings.ghostDepth}px) rotateY(${fixed(a)}deg) rotateX(${fixed(b)}deg)`
  }
}

/** 啟用游標回應；回傳停用的函式。 */
function enable(): () => void {
  const root = document.documentElement
  const settings = readSettings()
  const movers = new Map<HTMLElement, Mover>()
  const visible = new Set<HTMLElement>()
  const kinds: [Kind, HTMLElement[]][] = [
    ['tilt', Array.from(document.querySelectorAll<HTMLElement>(TILT))],
    ['magnet', Array.from(document.querySelectorAll<HTMLElement>(MAGNET))],
    ['ghost', Array.from(document.querySelectorAll<HTMLElement>(GHOST))],
  ]
  for (const [kind, elements] of kinds) {
    for (const element of elements) {
      movers.set(element, { element, kind, current: [...REST], from: [...REST], to: [...REST], start: -1 })
      if (kind === 'magnet') element.dataset.magnet = ''
    }
  }

  let x = 0
  let y = 0
  /** 游標在頁面內（收到過移動、還沒離開頁面或失去焦點）。 */
  let inside = false
  /** 正在展示內按下或拖曳時，那一個展示。 */
  let pressed: HTMLElement | null = null
  let dirty = false
  let frame = 0

  function write(mover: Mover) {
    mover.element.style.transform = transformOf(mover, settings)
  }

  function aim(mover: Mover, target: readonly number[], now: number) {
    if (target.every((value, index) => Math.abs(value - mover.to[index]) < SAME)) return
    mover.from = [...mover.current]
    mover.to = [...target]
    mover.start = now
  }

  /** 直接回到原位，不緩動。 */
  function snap(mover: Mover) {
    mover.current = [...REST]
    mover.from = [...REST]
    mover.to = [...REST]
    mover.start = -1
    mover.element.style.removeProperty('transform')
  }

  function tiltTarget(element: HTMLElement) {
    if (pressed === element) return REST
    const box = element.getBoundingClientRect()
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) return REST
    const under = document.elementFromPoint(x, y)
    if (under && element.contains(under) && under.closest(FLAT_OVER)) return REST
    const nx = clamp(((x - box.left) / box.width) * 2 - 1)
    const ny = clamp(((y - box.top) / box.height) * 2 - 1)
    // 游標所在的那一側往後退：右側時繞 Y 軸正轉，下方時繞 X 軸反轉。
    return [-ny * settings.tilt, nx * settings.tilt]
  }

  function magnetTarget(mover: Mover) {
    const { element } = mover
    // 鍵盤聚焦時不位移，焦點框留在原位。
    if (element.matches(':focus-visible')) return REST
    // 外接矩形扣掉目前寫入的位移，得到原本的位置。
    const box = element.getBoundingClientRect()
    const left = box.left - mover.current[0]
    const top = box.top - mover.current[1]
    const halfWidth = box.width / 2 + settings.reach
    const halfHeight = box.height / 2 + settings.reach
    const dx = x - (left + box.width / 2)
    const dy = y - (top + box.height / 2)
    if (Math.abs(dx) > halfWidth || Math.abs(dy) > halfHeight) return REST
    return [(dx / halfWidth) * settings.pull, (dy / halfHeight) * settings.pull]
  }

  function ghostTarget(element: HTMLElement) {
    const box = element.getBoundingClientRect()
    const nx = clamp((x - (box.left + box.width / 2)) / (window.innerWidth / 2))
    const ny = clamp((y - (box.top + box.height / 2)) / (window.innerHeight / 2))
    // 游標在右側時面向右（繞 Y 軸正轉），在上方時抬頭（繞 X 軸正轉）。
    return [nx * settings.turn, -ny * settings.lift]
  }

  function targetOf(mover: Mover) {
    if (!inside || !visible.has(mover.element)) return REST
    switch (mover.kind) {
      case 'tilt':
        return tiltTarget(mover.element)
      case 'magnet':
        return magnetTarget(mover)
      case 'ghost':
        return ghostTarget(mover.element)
    }
  }

  function tick(now: number) {
    frame = 0
    if (dirty) {
      dirty = false
      for (const mover of movers.values()) aim(mover, targetOf(mover), now)
    }
    let moving = false
    for (const mover of movers.values()) {
      if (mover.start < 0) continue
      const progress = Math.min(1, Math.max(0, (now - mover.start) / settings.follow))
      const eased = settings.ease(progress)
      mover.current = mover.from.map((from, index) => from + (mover.to[index] - from) * eased)
      if (progress >= 1) {
        mover.current = [...mover.to]
        mover.start = -1
      } else moving = true
      write(mover)
    }
    if (moving) frame = requestAnimationFrame(tick)
  }

  function update() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function snapAll() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    dirty = false
    for (const mover of movers.values()) snap(mover)
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    x = event.clientX
    y = event.clientY
    inside = true
    update()
  }
  const onLeave = (event: PointerEvent) => {
    if (event.relatedTarget) return
    inside = false
    update()
  }
  const onBlur = () => {
    inside = false
    pressed = null
    update()
  }
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    const exhibit = event.target instanceof Element ? event.target.closest<HTMLElement>(TILT) : null
    if (exhibit && movers.has(exhibit)) {
      pressed = exhibit
      update()
    }
  }
  const onUp = () => {
    if (!pressed) return
    pressed = null
    update()
  }
  const onHidden = () => {
    if (document.visibilityState !== 'hidden') return
    inside = false
    pressed = null
    snapAll()
  }
  const onResize = () => {
    snapAll()
    update()
  }

  const watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const element = entry.target as HTMLElement
      if (entry.isIntersecting) {
        visible.add(element)
        if (element.matches(GHOST)) element.dataset.float = ''
      } else {
        visible.delete(element)
        delete element.dataset.float
        const mover = movers.get(element)
        if (mover) snap(mover)
      }
    }
    update()
  })
  for (const element of movers.keys()) watcher.observe(element)

  document.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerout', onLeave, { passive: true })
  document.addEventListener('pointerdown', onDown, { passive: true, capture: true })
  window.addEventListener('pointerup', onUp, { passive: true, capture: true })
  window.addEventListener('pointercancel', onUp, { passive: true, capture: true })
  window.addEventListener('blur', onBlur)
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', onHidden)
  // 聚焦改變時重新計算：鍵盤聚焦到被吸住的按鈕時回到原位。
  document.addEventListener('focusin', update)
  root.classList.add('motion-pointer')

  return () => {
    watcher.disconnect()
    document.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerout', onLeave)
    document.removeEventListener('pointerdown', onDown, { capture: true })
    window.removeEventListener('pointerup', onUp, { capture: true })
    window.removeEventListener('pointercancel', onUp, { capture: true })
    window.removeEventListener('blur', onBlur)
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onHidden)
    document.removeEventListener('focusin', update)
    snapAll()
    for (const element of movers.keys()) {
      delete element.dataset.magnet
      delete element.dataset.float
    }
    root.classList.remove('motion-pointer')
  }
}

/**
 * 依媒體條件啟用或停用游標回應。條件之後改變（例如切換減少動態效果、接上或拔除滑鼠）時跟著切換。
 */
export function startPointer(query: MediaQueryList) {
  let stop: (() => void) | undefined
  const sync = () => {
    if (query.matches && !stop) stop = enable()
    else if (!query.matches && stop) {
      stop()
      stop = undefined
    }
  }
  sync()
  query.addEventListener('change', sync)
}
