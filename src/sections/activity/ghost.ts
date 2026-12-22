/**
 * 住在貢獻格子裡的幽靈。index.astro 在這一塊接近畫面時才動態載入這個模組。
 *
 * 行為：
 * - 開場：格子第一次有六成進到畫面時，各欄由暗亮起，幽靈由左飄到右、停在最後一天，約 3 秒播完，只播一次。
 * - 回報：游標移到某一格（觸控為點一下），幽靈飄過去，對話框顯示那一天的日期、次數與一句台詞。
 * - 遊走：沒有人操作時，每隔幾秒自己飄到某一天並講一句話。
 * - 作息：一段時間沒有人操作就打瞌睡；游標靠近或被點到會驚醒；醒著時朝游標的方向轉身。
 * - 被戳：點幽靈本身會彈一下、逃到別格並抗議；短時間內連戳三次就生氣，沉到格子底邊以下只露出頭，過一陣子才回來。
 * - 拖曳：按住幽靈可以拎起來，放開時落在最近的一格並回報那一天。
 *
 * 限制：
 * - 動作都是固定時間播完的 Web Animations，只動 translate、scale、rotate、opacity；拖曳時幽靈直接跟著指標。
 * - 這一塊離開畫面或分頁在背景時，所有計時器與動畫暫停，回來時從暫停處繼續。
 * - 偏好減少動態效果時：不開場、不遊走、不打瞌睡、不能戳或拖，幽靈停在最後一天；
 *   移到或點到格子時仍在那一格旁顯示資訊。
 * - 只有按在幽靈本身才拖曳（CSS 的 touch-action 只設在幽靈上），手指在格子其他地方滑動時頁面照常捲動。
 * - 不新增鍵盤停點；對話框對輔助技術隱藏，格子的替代文字已說明期間與總次數。
 * - 幽靈不帶 data-ghost、data-poke，不受 pointer.ts 與 poke.ts 影響。
 */
import type { SiteContent } from '../../data/content'
import { fill, plural, readText } from '../text'
import type { CalendarDay, ContributionCalendar } from './calendar'
import { CELL, PITCH, columnCount, dayAt, decodeCalendar } from './calendar'

type Activity = SiteContent['activity']

/** 建置時寫進 `.activity` 的 data-text 的文字（Activity.tsx）：對話框第一行的日期與次數，以及幽靈的台詞。 */
export interface GhostText {
  readonly months: Activity['activityCopy']['months']
  readonly weekdays: Activity['activityCopy']['weekdays']
  readonly day: Activity['activityCopy']['day']
  readonly lines: Activity['ghostLines']
}

type Mode = 'hold' | 'intro' | 'awake' | 'sleep' | 'hidden' | 'drag' | 'still'

/**
 * 隱藏的終端機（src/sections/terminal/）指揮幽靈的介面。
 * - 回覆：`ok` 照做；`already` 本來就是那個狀態；`still` 減少動態效果時不做這個動作；`outside` 日期不在格子裡。
 * - 開場還沒播或正在播、躲起來或被拎著時，先停在最後一天再接指令（與偏好改變時的 settle 相同）。
 */
export type GhostReply = 'ok' | 'already' | 'still' | 'outside'
export interface GhostControl {
  /** 飄到那一天並回報；格子不到一年，同一個月日最多一天。 */
  goto(month: number, date: number): GhostReply
  sleep(): GhostReply
  wake(): GhostReply
}

let control: GhostControl | undefined
const waiting = new Set<(control: GhostControl) => void>()

/** 等貢獻格子的幽靈啟動完成（index.astro 在格子接近畫面時才載入並啟動；格子第一次排版完成後才算數）。 */
export function whenGhost(): Promise<GhostControl> {
  if (control) return Promise.resolve(control)
  return new Promise((resolve) => waiting.add(resolve))
}

/** 從頁面上的格子查某個月日：格子的第一天、最後一天，以及那一天（不在格子裡時為 undefined）。不需要幽靈已啟動。 */
export function findGridDay(svg: SVGSVGElement, month: number, date: number) {
  const calendar = decodeCalendar(svg)
  if (!calendar) return undefined
  const count = calendar.counts.length
  let day: CalendarDay | undefined
  for (let index = 0; index < count; index++) {
    const candidate = dayAt(calendar, index)
    if (candidate.month === month && candidate.date === date) day = candidate
  }
  return { first: dayAt(calendar, 0), last: dayAt(calendar, count - 1), day }
}

/** 時間（毫秒）。 */
const TIME = {
  /** 游標停在同一格多久才飛過去，快速劃過時不會一路追。 */
  dwell: 110,
  /** 沒有人操作多久開始遊走，以及每次遊走之間再隨機多等多久。 */
  wander: 6500,
  wanderJitter: 3500,
  /** 沒有人操作多久打瞌睡。 */
  sleep: 30_000,
  /** 對話框停留：遊走、點一下、被戳、游標離開格子之後。 */
  sayWander: 3600,
  sayTap: 4200,
  sayPoke: 2400,
  sayLeave: 1400,
  /** 連戳的判定區間與生氣後躲多久。 */
  pokeWindow: 2600,
  hide: 7000,
  /** 開場時幽靈由左飄到右的時間；最後一欄在約 2.7 秒亮完。 */
  intro: 2400,
  /** 對話框淡入淡出、轉身、彈一下、沉下去或浮上來、打瞌睡的姿勢、放開後落到格子。 */
  fade: 160,
  turn: 260,
  hop: 520,
  sink: 520,
  doze: 900,
  drop: 280,
} as const

/** 拖曳的起始距離、驚醒的距離、轉身的死區（CSS 像素）。 */
const DRAG_START = 6
const WAKE_REACH = 72
const TURN_DEADZONE = 12
/** 連續空白幾天以上算「連續多天空白」。 */
const EMPTY_STREAK = 3
/** 躲起來時沉下去的比例（自身高度），只露出頭。 */
const SINK = '58%'

const EASE_MOVE = 'cubic-bezier(0.45, 0, 0.25, 1)'
const EASE_SETTLE = 'cubic-bezier(0.16, 1, 0.3, 1)'

interface Point {
  x: number
  y: number
}

/** 可暫停的具名計時器：同名的會取代前一個；暫停時記下剩餘時間，繼續時接著倒數。 */
function createTimers() {
  const items = new Map<string, { fn: () => void; left: number; due: number; handle: number }>()
  let paused = false
  const arm = (name: string) => {
    const item = items.get(name)
    if (!item) return
    item.due = performance.now() + item.left
    item.handle = window.setTimeout(() => {
      items.delete(name)
      item.fn()
    }, item.left)
  }
  return {
    set(name: string, ms: number, fn: () => void) {
      this.clear(name)
      items.set(name, { fn, left: ms, due: 0, handle: 0 })
      if (!paused) arm(name)
    },
    clear(name: string) {
      const item = items.get(name)
      if (item) window.clearTimeout(item.handle)
      items.delete(name)
    },
    clearAll() {
      for (const name of [...items.keys()]) this.clear(name)
    },
    pause() {
      if (paused) return
      paused = true
      const now = performance.now()
      for (const item of items.values()) {
        window.clearTimeout(item.handle)
        item.left = Math.max(0, item.due - now)
      }
    },
    resume() {
      if (!paused) return
      paused = false
      for (const name of items.keys()) arm(name)
    },
  }
}

/** 同一類台詞輪流使用，從隨機的一句開始；連續兩次不會一樣。 */
function createPicker() {
  const next = new Map<string, number>()
  return (key: string, lines: readonly string[]) => {
    const index = next.get(key) ?? Math.floor(Math.random() * lines.length)
    next.set(key, index + 1)
    return lines[index % lines.length]
  }
}

function localIso(now: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 每一天屬於哪一種資料梗的判斷依據。 */
function analyze(calendar: ContributionCalendar) {
  const { counts } = calendar
  const peak = Math.max(...counts)
  // 每一天所在的連續空白有幾天（有次數的日子為 0）。
  const streak = counts.map(() => 0)
  for (let i = 0; i < counts.length; ) {
    if (counts[i] !== 0) {
      i++
      continue
    }
    let end = i
    while (end < counts.length && counts[end] === 0) end++
    for (let k = i; k < end; k++) streak[k] = end - i
    i = end
  }
  const last = counts.length - 1
  return { peak, streak, last }
}

export function startActivity(root: HTMLElement) {
  const svg = root.querySelector<SVGSVGElement>('.activity-grid')
  const plot = root.querySelector<HTMLElement>('.activity-plot')
  const ghost = root.querySelector<HTMLElement>('.activity-ghost')
  const body = root.querySelector<HTMLElement>('.activity-body')
  const image = ghost?.querySelector<HTMLImageElement>('img')
  const calendar = svg ? decodeCalendar(svg) : undefined
  if (!svg || !plot || !ghost || !body || !image || !calendar) return
  const { months, weekdays, day: dayLine, lines: ghostLines } = readText<GhostText>(root)

  const days = calendar.counts.map((_, index) => dayAt(calendar, index))
  const columns = columnCount(calendar)
  const viewWidth = columns * PITCH - (PITCH - CELL)
  const { peak, streak, last } = analyze(calendar)
  const pick = createPicker()
  const timers = createTimers()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  // 目前回報的那一格的細框。
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  ring.classList.add('activity-pick')
  ring.setAttribute('width', String(CELL + 3))
  ring.setAttribute('height', String(CELL + 3))
  ring.setAttribute('rx', '3')
  ring.setAttribute('visibility', 'hidden')
  svg.append(ring)

  // 對話框：第一行是日期與次數（回報時才有），第二行是台詞。
  const bubble = document.createElement('div')
  bubble.className = 'activity-say'
  bubble.setAttribute('aria-hidden', 'true')
  bubble.hidden = true
  const bubbleDay = document.createElement('span')
  bubbleDay.className = 'activity-say-day'
  const bubbleText = document.createElement('span')
  bubble.append(bubbleDay, bubbleText)
  plot.append(bubble)

  let mode: Mode = 'hold'
  /** 幽靈目前（或正要前往）的那一天，以及底邊中點在格子容器內的座標。 */
  let current = days[last]
  let position: Point = { x: 0, y: 0 }
  /** 1 是原圖的方向，-1 是左右翻轉。 */
  let facing = 1
  /** 這一塊在畫面內，且分頁在前景。 */
  let visible = false
  let running = false
  /** 游標正在格子上（滑鼠）。 */
  let hovering = false
  let pokes = 0
  let lastPoke = 0
  /** 每次移動的編號，被新的移動取代時，舊的移動結束後不再回報。 */
  let trip = 0
  const pausedAnimations = new Set<Animation>()

  // ── 座標 ──────────────────────────────────────────────

  const unit = () => plot.clientWidth / viewWidth
  const ghostHeight = () => ghost.offsetHeight

  function anchorOf(day: CalendarDay): Point {
    const s = unit()
    return { x: (day.column * PITCH + CELL / 2) * s, y: day.row * PITCH * s - 0.5 * s }
  }

  /** 指標所在的那一天；不在任何一格上時回傳 undefined。 */
  function dayAtPoint(clientX: number, clientY: number): CalendarDay | undefined {
    const box = svg!.getBoundingClientRect()
    const s = box.width / viewWidth
    const column = Math.floor((clientX - box.left) / (PITCH * s))
    const row = Math.floor((clientY - box.top) / (PITCH * s))
    if (row < 0 || row > 6 || column < 0 || column >= columns) return undefined
    return days[column * 7 + row - days[0].row]
  }

  /** 離某個底邊中點最近的一天（拖曳放開時）。 */
  function nearestDay(point: Point): CalendarDay {
    const s = unit()
    const column = Math.max(0, Math.min(columns - 1, Math.round((point.x / s - CELL / 2) / PITCH)))
    const row = Math.max(0, Math.min(6, Math.round((point.y / s + 0.5) / PITCH)))
    const index = Math.max(0, Math.min(last, column * 7 + row - days[0].row))
    return days[index]
  }

  // ── 動畫 ──────────────────────────────────────────────

  const channels = new Map<string, Animation>()

  /**
   * 以目前畫面上的值為起點播一段動畫；同一個頻道的前一段直接被取代。
   * 播完後把結果寫回 inline style 並移除動畫，不會累積。
   */
  function tween(
    channel: string,
    element: HTMLElement,
    frames: Keyframe[],
    duration: number,
    easing: string = EASE_SETTLE,
  ): Promise<void> {
    const style = getComputedStyle(element)
    const start: Keyframe = {}
    for (const frame of frames) {
      for (const key of Object.keys(frame)) {
        if (key === 'offset' || key === 'easing') continue
        start[key] = style.getPropertyValue(key)
      }
    }
    channels.get(channel)?.cancel()
    const animation = element.animate([start, ...frames], { duration, easing, fill: 'forwards' })
    channels.set(channel, animation)
    if (!running) {
      animation.pause()
      pausedAnimations.add(animation)
    }
    return animation.finished.then(
      () => {
        // 元素被隱藏（display: none）時無法寫回，結果仍由 fill 保留到下一段動畫取代為止。
        try {
          animation.commitStyles()
          animation.cancel()
        } catch {
          // 保留 fill 的結果。
        }
        if (channels.get(channel) === animation) channels.delete(channel)
      },
      () => {
        if (channels.get(channel) === animation) channels.delete(channel)
        throw new Error('replaced')
      },
    )
  }

  /** 幽靈在畫面上目前的位置（移動中時是途中的位置）。 */
  function currentPoint(): Point {
    const [x = 0, y = 0] = getComputedStyle(ghost!).translate.split(' ').map((value) => Number.parseFloat(value) || 0)
    return { x, y }
  }

  /** 直接設定位置，取消進行中的移動。 */
  function place(point: Point) {
    channels.get('move')?.cancel()
    channels.delete('move')
    position = point
    ghost!.style.translate = `${point.x.toFixed(2)}px ${point.y.toFixed(2)}px`
  }

  function face(direction: number, immediate = false) {
    if (direction === facing && !immediate) return
    facing = direction
    const pose = { scale: `${facing} 1`, rotate: `${-4 * facing}deg` }
    if (immediate) {
      channels.get('pose')?.cancel()
      Object.assign(body!.style, pose)
      return
    }
    tween('pose', body!, [pose], TIME.turn).catch(() => {})
  }

  function faceToward(clientX: number) {
    const box = ghost!.getBoundingClientRect()
    const dx = clientX - (box.left + box.width / 2)
    if (Math.abs(dx) > TURN_DEADZONE) face(dx > 0 ? -1 : 1)
  }

  // ── 對話框 ────────────────────────────────────────────

  function showRing(day: CalendarDay | undefined) {
    if (!day) {
      ring.setAttribute('visibility', 'hidden')
      return
    }
    ring.setAttribute('x', String(day.column * PITCH - 1.5))
    ring.setAttribute('y', String(day.row * PITCH - 1.5))
    ring.setAttribute('visibility', 'visible')
  }

  /** 把對話框放在某個點（通常是幽靈頭頂）上方，水平方向限制在畫面內，尾巴指向那個點。 */
  function placeBubble(tip: Point) {
    const box = plot!.getBoundingClientRect()
    const viewport = document.documentElement.clientWidth
    const width = bubble.offsetWidth
    const height = bubble.offsetHeight
    const margin = 8
    const min = margin - box.left
    const max = viewport - margin - box.left - width
    const left = Math.max(min, Math.min(max, tip.x - width / 2))
    const top = tip.y - height - 7
    const tail = Math.max(12, Math.min(width - 12, tip.x - left))
    bubble.style.translate = `${left.toFixed(1)}px ${top.toFixed(1)}px`
    bubble.style.setProperty('--tail', `${tail.toFixed(1)}px`)
  }

  /** 幽靈頭頂的位置。躲起來時只露出頭，頭頂比較低。 */
  function headOf(point: Point) {
    const height = ghostHeight()
    const sunk = mode === 'hidden' ? height * Number.parseFloat(SINK) / 100 : 0
    return { x: point.x, y: point.y - height + sunk + 2 }
  }

  function say(text: string, options: { day?: CalendarDay; hold?: number; kind?: 'sleep'; at?: Point } = {}) {
    const { day, hold, kind, at } = options
    bubbleDay.hidden = !day
    if (day) {
      const count = calendar!.counts[day.index]
      bubbleDay.textContent = fill(plural(dayLine, count), {
        month: day.month,
        monthName: months[day.month - 1],
        date: day.date,
        weekday: weekdays[day.weekday],
        count,
      })
    }
    bubbleText.textContent = text
    if (kind) bubble.dataset.kind = kind
    else delete bubble.dataset.kind
    const wasHidden = bubble.hidden
    // 淡出中被叫住時，取消淡出（它結束後也不會再把對話框藏起來）。
    channels.get('bubble')?.cancel()
    bubble.hidden = false
    placeBubble(at ?? headOf(position))
    if (wasHidden && !reduced.matches) {
      bubble.style.opacity = '0'
      bubble.style.scale = '0.94'
      tween('bubble', bubble, [{ opacity: '1', scale: '1' }], TIME.fade).catch(() => {})
    } else {
      bubble.style.opacity = '1'
      bubble.style.scale = '1'
    }
    if (hold === undefined) timers.clear('hush')
    else timers.set('hush', hold, hush)
  }

  function hush() {
    timers.clear('hush')
    if (bubble.hidden) return
    if (reduced.matches) {
      bubble.hidden = true
      showRing(undefined)
      return
    }
    tween('bubble', bubble, [{ opacity: '0', scale: '0.96' }], TIME.fade).then(
      () => {
        bubble.hidden = true
      },
      () => {},
    )
    if (mode !== 'sleep') showRing(undefined)
  }

  // ── 台詞 ──────────────────────────────────────────────

  function lineFor(day: CalendarDay): string {
    const index = day.index
    const count = calendar!.counts[index]
    const level = calendar!.levels[index]
    if (index === last) {
      if (day.iso === localIso(new Date())) {
        return count > 0 ? pick('today', ghostLines.today) : pick('todayEmpty', ghostLines.todayEmpty)
      }
      return pick('lastDay', ghostLines.lastDay)
    }
    if (count === peak) return pick('peak', ghostLines.peak)
    if (streak[index] >= EMPTY_STREAK) return pick('emptyStreak', ghostLines.emptyStreak.map((line) => fill(line, { days: streak[index] })))
    if (day.weekday === 5 && level >= 3) return pick('friday', ghostLines.friday)
    if (count === 0) return pick('empty', ghostLines.empty)
    if (level === 1) return pick('low', ghostLines.low)
    if (level === 2) return pick('mid', ghostLines.mid)
    return pick('high', ghostLines.high)
  }

  function report(day: CalendarDay, hold?: number) {
    showRing(day)
    say(lineFor(day), { day, hold })
  }

  // ── 移動 ──────────────────────────────────────────────

  /** 飄到某一天；到達後回報（除非 then 另外指定）。被新的移動取代時不做任何事。 */
  function goTo(day: CalendarDay, after: (() => void) | undefined, duration?: number) {
    const id = ++trip
    const from = position
    const to = anchorOf(day)
    current = day
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    if (bubble.hidden === false) hush()
    showRing(undefined)
    if (distance < 1) {
      place(to)
      after?.()
      return
    }
    if (Math.abs(to.x - from.x) > 4) face(to.x > from.x ? -1 : 1)
    const time = duration ?? Math.max(380, Math.min(950, 300 + distance * 1.4))
    const lift = Math.min(10, 3 + distance * 0.05)
    position = to
    tween(
      'move',
      ghost!,
      [
        { offset: 0.5, translate: `${((from.x + to.x) / 2).toFixed(2)}px ${(Math.min(from.y, to.y) - lift).toFixed(2)}px` },
        { translate: `${to.x.toFixed(2)}px ${to.y.toFixed(2)}px` },
      ],
      time,
      EASE_MOVE,
    ).then(
      () => {
        if (id === trip) after?.()
      },
      () => {},
    )
  }

  // ── 作息 ──────────────────────────────────────────────

  /** 有人操作：重新計算遊走與打瞌睡的時間。 */
  function touched() {
    if (mode !== 'awake') return
    timers.set('wander', TIME.wander + Math.random() * TIME.wanderJitter, wander)
    timers.set('sleep', TIME.sleep, doze)
  }

  function wanderTarget(): CalendarDay {
    // 有資料梗的日子：最後一天、最高紀錄、連續空白的第一天、次數多的週五。
    const interesting = days.filter(
      ({ index, weekday }) =>
        index === last ||
        calendar!.counts[index] === peak ||
        (streak[index] >= EMPTY_STREAK && (index === 0 || streak[index - 1] === 0)) ||
        (weekday === 5 && calendar!.levels[index] >= 3),
    )
    const pool = Math.random() < 0.5 && interesting.length > 1 ? interesting : days
    const choices = pool.filter((day) => day.index !== current.index)
    return choices[Math.floor(Math.random() * choices.length)] ?? days[last]
  }

  function wander() {
    if (mode !== 'awake' || hovering) {
      timers.set('wander', TIME.wander, wander)
      return
    }
    const day = wanderTarget()
    goTo(day, () => report(day, TIME.sayWander))
    timers.set('wander', TIME.wander + Math.random() * TIME.wanderJitter, wander)
  }

  function doze() {
    if (mode !== 'awake') return
    if (hovering) {
      timers.set('sleep', TIME.sleep / 2, doze)
      return
    }
    mode = 'sleep'
    timers.clear('wander')
    hush()
    showRing(undefined)
    tween('pose', body!, [{ scale: `${facing} 1`, rotate: `${-12 * facing}deg` }], TIME.doze).catch(() => {})
    tween('image', image!, [{ scale: '0.95', rotate: '0deg', translate: '0 7%' }], TIME.doze).then(
      () => {
        if (mode === 'sleep') say(ghostLines.sleep, { kind: 'sleep' })
      },
      () => {},
    )
  }

  /** 驚醒：彈一下回到醒著的姿勢。quiet 時不說話（例如被拎起來或直接去回報）。 */
  function wake(quiet = false) {
    if (mode !== 'sleep') return
    mode = 'awake'
    hush()
    tween('pose', body!, [{ scale: `${facing} 1`, rotate: `${-4 * facing}deg` }], TIME.turn).catch(() => {})
    hop()
    if (!quiet) say(pick('wake', ghostLines.wake), { hold: TIME.sayPoke })
    touched()
  }

  /** 彈一下：先壓扁、再彈高、左右晃一下回正。 */
  function hop() {
    return tween(
      'image',
      image!,
      [
        { offset: 0.16, scale: '1.1 0.88', rotate: '0deg', translate: '0 0' },
        { offset: 0.38, scale: '0.93 1.1', rotate: '-6deg', translate: '0 -12%' },
        { offset: 0.62, scale: '1.03 0.97', rotate: '4deg', translate: '0 0' },
        { offset: 0.82, scale: '0.99 1.01', rotate: '-1.5deg', translate: '0 0' },
        { scale: '1', rotate: '0deg', translate: '0 0' },
      ],
      TIME.hop,
      'ease-out',
    ).catch(() => {})
  }

  // ── 被戳 ──────────────────────────────────────────────

  /** 逃到附近另一格（3 到 6 欄外，往遠離指標的方向）。 */
  function escapeTarget(awayFrom: number): CalendarDay {
    const box = ghost!.getBoundingClientRect()
    const prefer = awayFrom < box.left + box.width / 2 ? 1 : -1
    for (const direction of [prefer, -prefer]) {
      const column = current.column + direction * (3 + Math.floor(Math.random() * 4))
      if (column < 0 || column >= columns) continue
      const row = Math.floor(Math.random() * 7)
      const index = Math.max(0, Math.min(last, column * 7 + row - days[0].row))
      if (index !== current.index) return days[index]
    }
    return days[current.index === last ? 0 : last]
  }

  function poke(clientX: number) {
    const now = performance.now()
    pokes = now - lastPoke < TIME.pokeWindow ? pokes + 1 : 1
    lastPoke = now
    if (mode === 'hidden') {
      say(pick('hiddenPoke', ghostLines.hiddenPoke), { hold: TIME.sayPoke })
      return
    }
    if (mode === 'sleep') {
      wake()
      return
    }
    if (pokes >= 3) {
      hide(clientX)
      return
    }
    const target = escapeTarget(clientX)
    const line = pokes === 1 ? pick('poke', ghostLines.poke) : pick('pokeAgain', ghostLines.pokeAgain)
    void hop().then(() => {
      if (mode !== 'awake') return
      goTo(target, () => say(line, { hold: TIME.sayPoke }), 460)
    })
    touched()
  }

  function hide(clientX: number) {
    mode = 'hidden'
    pokes = 0
    timers.clear('wander')
    timers.clear('sleep')
    const day = escapeTarget(clientX)
    current = day
    const s = unit()
    const spot: Point = { x: anchorOf(day).x, y: (7 * PITCH - (PITCH - CELL)) * s + 1 }
    hush()
    showRing(undefined)
    const id = ++trip
    position = spot
    // 躲到格子底邊、沉下去之後，才在露出來的頭上方抱怨。
    tween('move', ghost!, [{ translate: `${spot.x.toFixed(2)}px ${spot.y.toFixed(2)}px` }], 520, EASE_MOVE)
      .then(() => {
        if (id !== trip || mode !== 'hidden') return
        ghost!.dataset.hidden = ''
        return tween('image', image!, [{ scale: '1', rotate: '0deg', translate: `0 ${SINK}` }], TIME.sink).then(() => {
          if (id === trip && mode === 'hidden') say(pick('hide', ghostLines.hide), { hold: TIME.sayPoke })
        })
      })
      .catch(() => {})
    timers.set('back', TIME.hide, comeBack)
  }

  function comeBack() {
    if (mode !== 'hidden') return
    hush()
    tween('image', image!, [{ scale: '1', rotate: '0deg', translate: '0 0' }], TIME.sink).then(
      () => {
        delete ghost!.dataset.hidden
        mode = 'awake'
        goTo(current, () => say(pick('back', ghostLines.back), { hold: TIME.sayPoke }))
        touched()
      },
      () => {},
    )
  }

  // ── 指標 ──────────────────────────────────────────────

  let dwellDay: CalendarDay | undefined

  function onGridMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    if (mode === 'still' || mode === 'hidden') {
      // 幽靈不動（減少動態效果，或正在生氣），資訊直接出現在那一格上方。
      const day = dayAtPoint(event.clientX, event.clientY)
      if (day && day !== dwellDay) {
        dwellDay = day
        reportStill(day)
      }
      return
    }
    if (mode !== 'awake' && mode !== 'sleep') return
    hovering = true
    const day = dayAtPoint(event.clientX, event.clientY)
    if (!day || day === dwellDay) return
    dwellDay = day
    timers.set('dwell', TIME.dwell, () => {
      if (mode === 'sleep') wake(true)
      if (mode !== 'awake') return
      goTo(day, () => report(day))
      touched()
    })
  }

  function onGridLeave(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    hovering = false
    dwellDay = undefined
    timers.clear('dwell')
    if (mode === 'awake' || mode === 'still' || mode === 'hidden') timers.set('hush', TIME.sayLeave, hush)
  }

  function onGridClick(event: MouseEvent) {
    const day = dayAtPoint(event.clientX, event.clientY)
    if (!day) return
    if (mode === 'still' || mode === 'hidden') {
      dwellDay = day
      reportStill(day, TIME.sayTap)
      return
    }
    if (mode === 'sleep') wake(true)
    if (mode !== 'awake') return
    dwellDay = day
    timers.clear('dwell')
    const touch = event instanceof PointerEvent && event.pointerType !== 'mouse'
    goTo(day, () => report(day, touch ? TIME.sayTap : undefined))
    touched()
  }

  /** 減少動態效果：幽靈不動，對話框直接出現在那一格上方。 */
  function reportStill(day: CalendarDay, hold?: number) {
    showRing(day)
    const s = unit()
    const tip = { x: (day.column * PITCH + CELL / 2) * s, y: day.row * PITCH * s - 1 }
    say(lineFor(day), { day, hold, at: tip })
  }

  let frame = 0
  let pointerX = 0
  let pointerY = 0
  function onDocumentMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !running) return
    pointerX = event.clientX
    pointerY = event.clientY
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      if (mode === 'awake') faceToward(pointerX)
      else if (mode === 'sleep') {
        const box = ghost!.getBoundingClientRect()
        const near = Math.hypot(pointerX - (box.left + box.width / 2), pointerY - (box.top + box.height / 2))
        if (near < WAKE_REACH) {
          faceToward(pointerX)
          wake()
        }
      }
    })
  }

  // 按住幽靈：移動超過一點距離就是拖曳，沒有移動就是戳。
  let press: { id: number; x: number; y: number; grab: Point } | undefined

  function onGhostDown(event: PointerEvent) {
    if (mode === 'hold' || mode === 'intro' || mode === 'still' || !event.isPrimary) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.preventDefault()
    // 指標已經放開（或不是真正的指標）時無法擷取；拖曳仍由幽靈自己的 pointermove 處理。
    try {
      ghost!.setPointerCapture(event.pointerId)
    } catch {
      // 不擷取也能完成這次按壓。
    }
    // 按住時停在原地（移動中就停在途中）。
    if (mode !== 'hidden') place(currentPoint())
    const box = plot!.getBoundingClientRect()
    const local = { x: event.clientX - box.left, y: event.clientY - box.top }
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, grab: { x: local.x - position.x, y: local.y - position.y } }
  }

  function onGhostMove(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return
    if (mode !== 'drag') {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < DRAG_START || mode === 'hidden') return
      if (mode === 'sleep') wake(true)
      mode = 'drag'
      root.dataset.dragging = ''
      timers.clear('wander')
      timers.clear('sleep')
      timers.clear('dwell')
      ++trip
      channels.get('image')?.cancel()
      image!.style.scale = '1'
      image!.style.rotate = '0deg'
      image!.style.translate = '0 0'
    }
    const box = plot!.getBoundingClientRect()
    const next = {
      x: Math.max(0, Math.min(box.width, event.clientX - box.left - press.grab.x)),
      y: Math.max(0, Math.min(box.height, event.clientY - box.top - press.grab.y)),
    }
    if (Math.abs(next.x - position.x) > 2) face(next.x > position.x ? -1 : 1)
    place(next)
    showRing(nearestDay(next))
    if (bubble.hidden || bubbleDay.hidden === false) say(pick('drag', ghostLines.drag))
    else placeBubble(headOf(position))
  }

  function onGhostUp(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return
    press = undefined
    if (ghost!.hasPointerCapture(event.pointerId)) ghost!.releasePointerCapture(event.pointerId)
    if (mode === 'drag') {
      mode = 'awake'
      delete root.dataset.dragging
      const day = nearestDay(position)
      goTo(day, () => report(day, TIME.sayTap), TIME.drop)
      touched()
      return
    }
    if (event.type === 'pointerup') poke(event.clientX)
  }

  // ── 開場與狀態 ────────────────────────────────────────

  function intro() {
    mode = 'intro'
    root.dataset.intro = 'run'
    const s = unit()
    // 從第一欄的左緣出發：窄螢幕時幽靈的左半邊落在頁面留白內，不會超出畫面。
    const startX = 0
    const end = anchorOf(days[last])
    const middle = 2.6 * PITCH * s
    // 由左飄到右，上下輕輕起伏，最後落在最後一天。
    const frames: Keyframe[] = [0.2, 0.4, 0.6, 0.8].map((offset, i) => ({
      offset,
      translate: `${(startX + (end.x - startX) * offset).toFixed(2)}px ${(middle + (i % 2 ? 0.6 : -0.6) * PITCH * s).toFixed(2)}px`,
    }))
    place({ x: startX, y: middle })
    face(-1, true)
    position = end
    current = days[last]
    ghost!.style.opacity = '0'
    tween('fade', ghost!, [{ opacity: '1' }], 400, 'ease-out').catch(() => {})
    const flight = tween(
      'move',
      ghost!,
      [...frames, { translate: `${end.x.toFixed(2)}px ${end.y.toFixed(2)}px` }],
      TIME.intro,
      'cubic-bezier(0.3, 0, 0.5, 1)',
    ).then(() => face(1))
    // 各欄亮起是 CSS 動畫；與幽靈的飛行都結束（暫停時跟著延後）才進入一般狀態，並回報最後一天。
    const lights = svg!.getAnimations({ subtree: true }).map((animation) => animation.finished)
    void Promise.allSettled([flight, ...lights]).then(() => {
      if (mode !== 'intro') return
      delete root.dataset.intro
      mode = 'awake'
      report(days[last], TIME.sayTap)
      touched()
    })
  }

  /** 減少動態效果或程式接手時：停在最後一天，所有進行中的動作直接結束。 */
  function settle(next: 'awake' | 'still') {
    timers.clearAll()
    for (const animation of channels.values()) animation.cancel()
    channels.clear()
    pausedAnimations.clear()
    delete root.dataset.intro
    delete root.dataset.dragging
    delete ghost!.dataset.hidden
    press = undefined
    ++trip
    ghost!.style.opacity = ''
    image!.style.scale = ''
    image!.style.rotate = ''
    image!.style.translate = ''
    bubble.hidden = true
    showRing(undefined)
    current = days[last]
    place(anchorOf(current))
    face(1, true)
    mode = next
    if (next === 'awake') {
      touched()
    }
  }

  function syncRunning() {
    const next = visible && document.visibilityState === 'visible'
    if (next === running) return
    running = next
    if (running) {
      timers.resume()
      // 暫停期間被取代（已取消）的動畫不再播放。
      for (const animation of pausedAnimations) if (animation.playState === 'paused') animation.play()
      pausedAnimations.clear()
    } else {
      timers.pause()
      for (const animation of root.getAnimations({ subtree: true })) {
        if (animation.playState === 'running') {
          animation.pause()
          pausedAnimations.add(animation)
        }
      }
    }
  }

  function applyPreference() {
    // 偏好改變時不補播開場，直接停在最後一天。
    if (reduced.matches) {
      delete root.dataset.motion
      settle('still')
    } else {
      root.dataset.motion = ''
      settle('awake')
    }
  }

  // ── 啟動 ──────────────────────────────────────────────

  root.dataset.live = ''
  place(anchorOf(current))
  if (reduced.matches) {
    mode = 'still'
  } else {
    root.dataset.motion = ''
    root.dataset.intro = 'hold'
  }

  const watcher = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        visible = entry.isIntersecting
        syncRunning()
        if (mode === 'hold' && entry.intersectionRatio >= 0.6) intro()
      }
    },
    { threshold: [0, 0.6] },
  )
  watcher.observe(plot)

  const relayout = () => {
    if (mode === 'drag' || mode === 'intro' || mode === 'hold') return
    const spot = mode === 'hidden' ? { x: anchorOf(current).x, y: plot.clientHeight + 1 } : anchorOf(current)
    place(spot)
    if (!bubble.hidden) hush()
  }
  new ResizeObserver(() => {
    relayout()
    if (!control) publish()
  }).observe(plot)

  svg.addEventListener('pointermove', onGridMove, { passive: true })
  svg.addEventListener('pointerleave', onGridLeave, { passive: true })
  svg.addEventListener('click', onGridClick)
  ghost.addEventListener('pointerdown', onGhostDown)
  ghost.addEventListener('pointermove', onGhostMove)
  ghost.addEventListener('pointerup', onGhostUp)
  ghost.addEventListener('pointercancel', onGhostUp)
  ghost.addEventListener('lostpointercapture', onGhostUp)
  ghost.addEventListener('dragstart', (event) => event.preventDefault())
  document.addEventListener('pointermove', onDocumentMove, { passive: true })
  document.addEventListener('visibilitychange', syncRunning)
  reduced.addEventListener('change', applyPreference)

  // ── 給終端機的介面 ────────────────────────────────────

  function takeOver() {
    if (mode === 'hold' || mode === 'intro' || mode === 'hidden' || mode === 'drag') settle('awake')
  }

  const api: GhostControl = {
    goto(month, date) {
      const day = days.findLast((candidate) => candidate.month === month && candidate.date === date)
      if (!day) return 'outside'
      dwellDay = day
      if (mode === 'still') {
        reportStill(day, TIME.sayTap)
        return 'ok'
      }
      takeOver()
      if (mode === 'sleep') wake(true)
      goTo(day, () => report(day, TIME.sayTap))
      touched()
      return 'ok'
    },
    sleep() {
      if (mode === 'still') return 'still'
      if (mode === 'sleep') return 'already'
      takeOver()
      doze()
      return 'ok'
    },
    wake() {
      if (mode === 'still') return 'still'
      if (mode === 'sleep') {
        wake()
        return 'ok'
      }
      takeOver()
      // 被下一段動作取代時 hop 會 reject；這裡不需要等它播完。
      hop().catch(() => {})
      return 'already'
    },
  }

  /**
   * 格子第一次排版（ResizeObserver 的第一次回呼）之後才交出介面：在那之前下的指令，
   * 飛行會被排版時的 place() 取消、回報的對話框也會被收起。
   */
  function publish() {
    control = api
    for (const resolve of waiting) resolve(api)
    waiting.clear()
  }
}
