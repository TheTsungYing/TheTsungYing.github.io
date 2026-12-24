/**
 * 隱藏的終端機本體。launcher.ts 在訪客第一次開啟時才動態載入這個模組（連同 terminal.css），並傳入頁面語言的文字。
 *
 * - 以 `<dialog>` 的 showModal 開在最上層，不改變頁面高度；開啟時頁面其他部分不可操作。
 *   視窗依 visualViewport 擺放，手機鍵盤彈出時跟著可見區域縮小，輸入列留在畫面內。
 * - Esc、`exit`、標題列的關閉按鈕或點視窗外關閉，焦點回到開啟前的元素；指令前往過頁面某處時，下一個 Tab 從那裡開始。
 * - 操控頁面的指令（`cd`、`feed`、`sky`、`open`、`ghost goto|sleep|wake|hide`、`flow play`）讓終端機停靠：
 *   同一個 `<dialog>` 關掉後改以 show() 開啟，縮成貼齊畫面底部的一條，頁面恢復可捲動、可操作，焦點留在輸入列。
 *   用原生的非 modal 對話框，頁面的 inert、最上層與 backdrop 都由瀏覽器解除，不必自己模擬。
 *   放不進停靠高度的輸出與標題列的展開按鈕會回到完整大小（modal）。觸控裝置不停靠，關閉後再前往。
 * - `tour` 把五個指令依序填進輸入列，由訪客自己送出；送出別的指令、`q` 或關閉終端機就結束。進度只在記憶體裡。
 * - 前往一律用一般的頁內連結，網址、捲動與焦點起點都沿用瀏覽器原生的行為。
 * - 輸入與輸出一律是純文字（textContent），不解讀 HTML、不執行；除了動態載入的模組與圖片，只有 `cat llms.txt` 與 `cat humans.txt` 會向同源取得本站該語言的那個檔案。
 * - 開啟、關閉、停靠與展開各在 200ms 內播完；偏好減少動態效果時直接出現與消失，幽靈不移動。
 * - 訪客第一次做到某些事（MILESTONES）時，往瀏覽器的 console 多印一行，接在頁面載入時的提示（consoleHint.ts）之後。
 * - 文字在 src/data/terminal.ts 與 src/data/en/terminal.ts。`ls` 的區塊來自 `site.sectionPaths`，區塊的 key 就是頁面上該區塊的 id；
 *   主要專案從頁面上的 `article[data-project]` 讀取，錨點 id 是建置時由 projectAnchorId 產生的那一個。
 * - 操控網站的指令（F 批）都走各區塊既有的程式：天空與月相見 almanac.ts，貢獻格子的幽靈見
 *   activity/ghost.ts 的 `whenGhost()`，流程圖按既有的重播按鈕，專案打開卡片既有的 details。
 *   這些模組與專案資料在用到時才動態載入，與頁面共用同一份。
 */
import type { Localized } from '../../data/content'
import type { terminal } from '../../data/terminal'
import type { Project } from '../../data/types'
import type { GhostControl } from '../activity/ghost'
import { checkOrder, runCheck } from './checks'
import { consoleArgs } from './consoleLine'
import type { ConsoleTone } from './consoleLine'
// 以字串匯入、建立終端機時才插入頁面：直接匯入的話，Astro 會把它併進首頁一開始就載入的樣式。
import styles from './terminal.css?inline'

/** 時間（毫秒）。 */
const TIME = {
  open: 160,
  close: 120,
  /** 停靠與展開的轉場。 */
  dock: 180,
  /** 觸控裝置：前往頁面的指令送出後，先停留在畫面上這麼久再關閉並前往。 */
  leave: 260,
  /** 幽靈探頭一次的總時間；減少動態效果時靜止顯示的時間。 */
  ghost: 1800,
  ghostStill: 1400,
  /** `ghostsay`：探頭並說話的總時間；減少動態效果時靜止顯示的時間。 */
  ghostSay: 3600,
  ghostSayStill: 3000,
  /** `test` 每一項之間的間隔：六項加總結在 1.5 秒內出完。 */
  testStep: 200,
  /** 前往目標後，等它進到畫面內再動作的最長時間；等幽靈模組啟動的最長時間。 */
  arrive: 3000,
  ghostWait: 6000,
} as const

/** `ghostsay` 最多說幾個字。 */
const SAY_MAX = 40
/** 彩蛋進度存在瀏覽器本機的鍵。 */
const FOUND_KEY = 'tsungying:terminal:found'
/** 不列在 help 的編輯器名稱，對應到 data 裡的回應。 */
const EDITORS = { vi: 'vim', vim: 'vim', nvim: 'vim', emacs: 'emacs', nano: 'nano', code: 'code' } as const
/** 會被當成「安裝」的指令開頭；整行與專案的 install.command 相同時改為複製。 */
const INSTALLERS = new Set(['pip', 'pip3', 'npm', 'npx', 'pnpm', 'yarn'])

/** 輸出最多保留的行數，超過時移除最舊的。 */
const MAX_LINES = 400
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
const COMMANDS = [
  'help', 'ls', 'cd', 'whoami', 'contact', 'cat', 'ghost', 'feed', 'git', 'clear', 'exit', 'pwd',
  'sky', 'moon', 'open', 'flow', 'neofetch', 'test', 'ghostsay', 'man', 'history', 'date', 'tour',
] as const
/** `sky` 後面可以接的動作；其他的當作日期。 */
const SKY_ACTIONS = ['night', 'now', 'meteor'] as const

/** 幽靈從視窗下緣探出頭、左右晃一下、再縮回去。只動 transform。 */
const PEEK: Keyframe[] = [
  { offset: 0, transform: 'translateY(105%) rotate(6deg)', easing: EASE_OUT },
  { offset: 0.3, transform: 'translateY(12%) rotate(-4deg)', easing: 'ease-in-out' },
  { offset: 0.46, transform: 'translateY(16%) rotate(3deg)', easing: 'ease-in-out' },
  { offset: 0.68, transform: 'translateY(14%) rotate(0deg)', easing: 'cubic-bezier(0.5, 0, 0.75, 0)' },
  { offset: 1, transform: 'translateY(105%) rotate(6deg)' },
]

/** `ghostsay`：同樣探頭，但停久一點讓人讀完對話框。 */
const PEEK_SAY: Keyframe[] = [
  { offset: 0, transform: 'translateY(105%) rotate(6deg)', easing: EASE_OUT },
  { offset: 0.16, transform: 'translateY(12%) rotate(-4deg)', easing: 'ease-in-out' },
  { offset: 0.26, transform: 'translateY(16%) rotate(3deg)', easing: 'ease-in-out' },
  { offset: 0.38, transform: 'translateY(14%) rotate(0deg)' },
  { offset: 0.86, transform: 'translateY(14%) rotate(0deg)', easing: 'cubic-bezier(0.5, 0, 0.75, 0)' },
  { offset: 1, transform: 'translateY(105%) rotate(6deg)' },
]
const BUBBLE_SAY: Keyframe[] = [
  { offset: 0, opacity: 0 },
  { offset: 0.18, opacity: 0 },
  { offset: 0.24, opacity: 1 },
  { offset: 0.8, opacity: 1 },
  { offset: 0.86, opacity: 0 },
  { offset: 1, opacity: 0 },
]

/** 一種語言的終端機文字。 */
export type TerminalText = Localized<typeof terminal>

/** 頁面語言的文字，`openTerminal` 第一次開啟時設定；這個模組的其他程式都在那之後才執行。 */
let copy: TerminalText

type Egg = keyof TerminalText['achievements']['names']
/** 彩蛋的順序，也是 `achievements` 列出的順序。 */
const EGGS: readonly Egg[] = ['editor', 'dotfiles', 'env', 'claude', 'codex', 'seeker']

/** 印在瀏覽器 console 的事件與各自的狀態；說明在 `consoleLog.lines`。 */
const MILESTONES = {
  opened: 'pass',
  command: 'pass',
  tour: 'pass',
  ghost: 'pass',
  eggs: 'pass',
  sudo: 'warn',
  rm: 'fail',
} as const satisfies Readonly<Record<keyof TerminalText['consoleLog']['lines'], ConsoleTone>>

type Milestone = keyof typeof MILESTONES
const reached = new Set<Milestone>()

/**
 * 往瀏覽器的 console 多印一行；每個事件在一次頁面載入期間只印一次。
 * 一律用 console.log：WARN、FAIL 是文字內容，不是這個網站的警告或錯誤。
 */
function milestone(event: Milestone) {
  if (reached.has(event)) return
  reached.add(event)
  const tone = MILESTONES[event]
  const { status, lines } = copy.consoleLog
  console.log(...consoleArgs([], [{ tone, status: status[tone], text: lines[event] }]))
}

type Tone = 'muted' | 'dir' | 'key' | 'pass' | 'fail' | 'copy'
type Segment = string | readonly [text: string, tone: Tone]

type Place =
  | { readonly kind: 'home' | 'outside' | 'file' | 'missing' }
  | { readonly kind: 'served'; readonly name: string; readonly path: string }
  | { readonly kind: 'section' | 'project'; readonly id: string; readonly name: string }

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function hidden<T extends Element>(node: T): T {
  node.setAttribute('aria-hidden', 'true')
  return node
}

function commonPrefix(a: string, b: string) {
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(0, i)
}

/** 頁面上的四個主要專案：slug 與卡片的錨點 id。 */
function projects() {
  return Array.from(document.querySelectorAll<HTMLElement>('#projects article[data-project]'))
    .filter((card) => card.id && card.dataset.project)
    .map((card) => ({ id: card.id, name: card.dataset.project as string }))
}

/** 專案名稱比對：不分大小寫，忽略空白與連字號（`AI CAD Workshop` 與 `ai-cad-workshop` 相同）。 */
const loose = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

/** 等某個元素進到畫面內（大部分）再動作；超過 TIME.arrive 也照做。回傳取消的函式。 */
function whenInView(target: Element, then: () => void) {
  // 比視窗高很多的目標（例如窄螢幕上的流程圖）到不了固定比例，門檻改以佔滿視窗的六成五為準。
  const ratio = Math.min(0.35, (window.innerHeight * 0.65) / Math.max(1, target.getBoundingClientRect().height))
  let done = false
  const finish = () => {
    if (done) return
    done = true
    watcher.disconnect()
    window.clearTimeout(timer)
    then()
  }
  const watcher = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= ratio)) finish()
  }, { threshold: [ratio] })
  const timer = window.setTimeout(finish, TIME.arrive)
  watcher.observe(target)
  return () => {
    done = true
    watcher.disconnect()
    window.clearTimeout(timer)
  }
}

/** 讓下一個 Tab 從這個元素開始，焦點本身不留在上面：與頁內連結跳轉後的狀態相同。 */
function startFrom(target: HTMLElement) {
  const added = !target.hasAttribute('tabindex')
  if (added) target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.blur()
  if (added) target.removeAttribute('tabindex')
}

/** 頁面語言的專案資料，`cat projects/<專案>` 用到時才下載。英文版把英文文字合回共用資料，與建置頁面時相同。 */
async function loadProjects(): Promise<readonly Project[]> {
  const { projects: base } = await import('../../data/projects')
  if (document.documentElement.lang !== 'en') return base
  const [{ localizeProjects }, { projectTexts }] = await Promise.all([
    import('../../data/localize'),
    import('../../data/en/projects'),
  ])
  return localizeProjects(base, projectTexts)
}

const isEgg = (value: unknown): value is Egg => typeof value === 'string' && (EGGS as readonly string[]).includes(value)

/** 讀取與儲存找到的彩蛋。瀏覽器不能儲存時只記在這次開啟的頁面裡。 */
function createFound() {
  const found = new Set<Egg>()
  let stored = true
  /** 已儲存的進度；內容損毀時當作沒有。存取本身失敗（停用儲存）時丟出例外。 */
  const load = (): readonly Egg[] => {
    const raw = localStorage.getItem(FOUND_KEY)
    try {
      const saved: unknown = JSON.parse(raw ?? '[]')
      return Array.isArray(saved) ? saved.filter(isEgg) : []
    } catch {
      return []
    }
  }
  try {
    for (const egg of load()) found.add(egg)
  } catch {
    stored = false
  }
  return {
    found,
    get stored() {
      return stored
    },
    /** 第一次找到時回傳 true。 */
    add(egg: Egg) {
      if (found.has(egg)) return false
      found.add(egg)
      try {
        // 先併入其他分頁在這段期間找到的，再一起存回去，彼此不會覆蓋。
        for (const saved of load()) found.add(saved)
        localStorage.setItem(FOUND_KEY, JSON.stringify(EGGS.filter((candidate) => found.has(candidate))))
        stored = true
      } catch {
        stored = false
      }
      return true
    },
  }
}

/** 把 `cd`、`ls`、`cat` 的參數對應到頁面上的位置。只有一層區塊，`projects` 底下多一層專案。 */
function resolve(path: string): Place {
  if (['~', '~/', '.', './'].includes(path)) return { kind: 'home' }
  if (path.startsWith('..') || path.startsWith('/')) return { kind: 'outside' }
  const clean = path.replace(/^~\//, '').replace(/^\.\//, '').replace(/\/+$/, '')
  if (clean === copy.file) return { kind: 'file' }
  const served = copy.servedFiles.find((candidate) => candidate.name === clean)
  if (served) return { kind: 'served', ...served }
  const [head, child, ...rest] = clean.split('/')
  const section = copy.sections.find((candidate) => candidate.name === head)
  if (!section || !document.getElementById(section.id)) return { kind: 'missing' }
  if (child === undefined) return { kind: 'section', ...section }
  if (rest.length || section.id !== 'projects') return { kind: 'missing' }
  const project = projects().find((candidate) => candidate.name === child)
  return project ? { kind: 'project', ...project } : { kind: 'missing' }
}

function build() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const coarse = matchMedia('(pointer: coarse)')

  document.head.append(element('style', undefined, styles))

  const dialog = element('dialog', 'term')
  dialog.setAttribute('aria-label', copy.name)
  const frame = element('div', 'term-window')
  const bar = element('div', 'term-bar')
  const close = element('button', 'term-close')
  close.type = 'button'
  close.setAttribute('aria-label', copy.closeLabel)
  close.append(hidden(element('span', undefined, '×')))
  // 只在停靠時顯示（terminal.css）。
  const grow = element('button', 'term-expand')
  grow.type = 'button'
  grow.setAttribute('aria-label', copy.expandLabel)
  grow.append(hidden(element('span', 'term-chevron')))
  bar.append(hidden(element('span', 'term-dots')), hidden(element('span', 'term-title', copy.title)), grow, close)

  const body = element('div', 'term-body')
  const screen = element('div', 'term-screen')
  const log = element('div', 'term-log')
  log.setAttribute('role', 'log')
  const form = element('form', 'term-line')
  const input = element('input', 'term-input')
  input.type = 'text'
  input.name = 'command'
  input.autocomplete = 'off'
  input.spellcheck = false
  input.maxLength = 200
  input.autofocus = true
  input.enterKeyHint = 'send'
  input.setAttribute('autocapitalize', 'off')
  input.setAttribute('autocorrect', 'off')
  input.setAttribute('aria-label', copy.inputLabel)
  form.append(hidden(element('span', 'term-ps', copy.prompt)), input)
  screen.append(log, form)
  body.append(screen)
  frame.append(bar, body)
  dialog.append(frame)
  document.body.append(dialog)

  let opener: Element | null = null
  let closing: Promise<void> | undefined
  let settled = true
  /** 指令已送出、頁面還沒開始動作的這段時間；這時不接受下一個指令。 */
  let leaving = false
  /** 目前是否停靠在畫面底部。 */
  let docked = false
  /** 最近一次指令前往的地方；關閉時焦點起點落在這裡，不回到開啟前的元素。 */
  let landed: HTMLElement | undefined
  /** 取消前一個指令還在等目標進入畫面的動作：訪客已經前往別處時不再執行。 */
  let forget: (() => void) | undefined
  /** 最近一次送出的指令在記錄裡的那一行，以及它是否操控了頁面。 */
  let lastEcho: HTMLElement | undefined
  let departed = false
  /** 最近一個指令還沒做完的部分：動態載入後才印的輸出，以及停靠的轉場。導覽等它們結束才說下一步。 */
  let work: Promise<unknown> = Promise.resolve()
  let docking: Promise<unknown> = Promise.resolve()
  /** 進行中的導覽，每一次 `tour` 是一個新的物件；`at` 是目前這一步的位置，`waiting` 是這一步已送出、還沒說下一步。 */
  let guide: { readonly commands: readonly string[]; at: number; waiting?: boolean } | undefined
  let entering: Animation[] = []
  /** 目前這一輪 `test` 的編號；`clear` 或再執行一次 `test` 時加一，舊一輪剩下的輸出就不再印出。 */
  let testRun = 0
  const past: string[] = []
  let cursor = 0
  let draft = ''

  // —— 輸出 ——

  const scrollEnd = () => {
    screen.scrollTop = screen.scrollHeight
  }

  function line(segments: readonly Segment[], className = 'term-out') {
    const row = element('p', className)
    for (const segment of segments) {
      if (typeof segment === 'string') row.append(segment)
      else row.append(element('span', `term-${segment[1]}`, segment[0]))
    }
    log.append(row)
    while (log.childElementCount > MAX_LINES) log.firstElementChild?.remove()
    return row
  }
  const say = (text: string, tone?: Tone) => line([tone ? [text, tone] : text])

  function echo(value: string) {
    const row = element('p', 'term-echo')
    row.append(hidden(element('span', 'term-ps', `${copy.prompt} `)), value)
    log.append(row)
    return row
  }

  function names(items: readonly string[], tone: Tone) {
    const segments: Segment[] = []
    for (const item of items) {
      if (segments.length) segments.push('  ')
      segments.push([item, tone])
    }
    line(segments)
  }

  // —— 指令 ——

  const servedNames = copy.servedFiles.map((file) => file.name)

  function rows(items: readonly (readonly [string, string])[], className = 'term-row') {
    for (const [key, text] of items) {
      const row = element('p', className)
      row.append(element('span', 'term-key', key), element('span', undefined, text))
      log.append(row)
    }
  }

  function help() {
    say(copy.help.heading)
    rows(copy.help.rows)
    for (const group of copy.helpMore.groups) {
      say(group.heading)
      // F 批的指令比較長，用較寬的欄；原本的列表維持原樣。
      rows(group.rows, 'term-row term-row-wide')
    }
    say(copy.help.footer, 'muted')
    say(copy.helpMore.hint, 'muted')
  }

  function list(args: readonly string[]) {
    const path = args.find((arg) => !arg.startsWith('-'))
    const place = path === undefined ? ({ kind: 'home' } as const) : resolve(path)
    // `-a`、`-la`、`--all` 之類：家目錄多一個 .env。
    const all = args.some((arg) => arg === '--all' || /^-[a-z]*a/i.test(arg))
    switch (place.kind) {
      case 'home':
        line([
          ...(all ? ['.env  '] : []),
          ...copy.sections.flatMap((section) => [[`${section.name}/`, 'dir'] as const, '  ']),
          [copy.file, ...servedNames].join('  '),
        ])
        if (all) unlock('dotfiles')
        return
      case 'file':
        say(copy.file)
        return
      case 'served':
        say(place.name)
        return
      case 'section':
        if (place.id === 'projects') names(projects().map((project) => `${project.name}/`), 'dir')
        else say(copy.ls.noFiles(place.name))
        return
      case 'project':
        say(copy.ls.noFiles(place.name))
        return
      default:
        say(copy.ls.missing(path ?? ''))
    }
  }

  function change(args: readonly string[]) {
    if (args.length > 1) return say(copy.cd.tooMany)
    const path = args[0]
    const place = path === undefined ? ({ kind: 'home' } as const) : resolve(path)
    switch (place.kind) {
      case 'home':
        return leave('#main')
      case 'section':
      case 'project':
        return leave(`#${place.id}`)
      case 'file':
      case 'served':
        return say(copy.cd.notDirectory(path ?? ''))
      case 'outside':
        return say(copy.cd.outside)
      default:
        return say(copy.cd.missing(path ?? ''))
    }
  }

  function read(args: readonly string[]) {
    const path = args[0]
    if (path === undefined) return say(copy.cat.noFile)
    if (['.env', './.env', '~/.env'].includes(path)) {
      copy.hidden.env.forEach((text) => say(text, 'muted'))
      return unlock('env')
    }
    const place = resolve(path)
    if (place.kind === 'file') return copy.cat.ghost.forEach((text) => say(text))
    if (place.kind === 'served') return background(showServed(place.name, place.path))
    if (place.kind === 'project') return background(showProject(place.name))
    if (place.kind === 'home' || place.kind === 'section') {
      return say(copy.cat.directory(path))
    }
    return say(copy.cat.missing(path))
  }

  /** `contact`：標籤以空白補到同寬，內容可以選取複製；純文字，不產生連結。 */
  function contact() {
    say(copy.contact.lead)
    const width = Math.max(...copy.contact.rows.map(([label]) => label.length))
    for (const [label, value] of copy.contact.rows) line([[label.padEnd(width), 'key'], ' ', value])
  }

  function gitLog() {
    say(copy.git.head, 'key')
    for (const text of copy.git.footer) say(`    ${text}`)
    say(copy.git.tail, 'muted')
  }

  let ghost: HTMLImageElement | undefined
  let ghostRun: Animation | undefined
  let ghostTimer = 0
  let bubble: HTMLElement | undefined
  let bubbleRun: Animation | undefined
  /** 幽靈探頭；有 `text` 時（ghostsay）停久一點並用對話框說出來。 */
  function summon(text?: string) {
    bubbleRun?.cancel()
    if (bubble) bubble.hidden = true
    if (text !== undefined) {
      bubble ??= hidden(element('p', 'term-bubble'))
      bubble.textContent = text
      bubble.hidden = false
      body.append(bubble)
    }
    if (!ghost) {
      ghost = element('img', 'term-ghost')
      ghost.src = '/images/ghost-hello.webp'
      ghost.alt = ''
      ghost.width = 640
      ghost.height = 669
      ghost.decoding = 'async'
      ghost.draggable = false
      body.append(ghost)
    }
    const img = ghost
    ghostRun?.cancel()
    window.clearTimeout(ghostTimer)
    const note = text === undefined ? undefined : bubble
    if (reduced.matches) {
      img.dataset.still = ''
      ghostTimer = window.setTimeout(() => {
        delete img.dataset.still
        if (note) note.hidden = true
      }, note ? TIME.ghostSayStill : TIME.ghostStill)
      return
    }
    delete img.dataset.still
    if (!note) {
      ghostRun = img.animate(PEEK, { duration: TIME.ghost })
      return
    }
    ghostRun = img.animate(PEEK_SAY, { duration: TIME.ghostSay })
    bubbleRun = note.animate(BUBBLE_SAY, { duration: TIME.ghostSay, fill: 'forwards' })
    bubbleRun.onfinish = () => {
      note.hidden = true
    }
  }

  /**
   * 讓出頁面再做 `go`（前往 `target`、操作頁面）：停靠到畫面底部；已經停靠時立刻動作。
   * 觸控裝置的螢幕鍵盤加上停靠的終端機會蓋滿頁面，所以讓指令停留一下就關閉。
   */
  function depart(target: HTMLElement | null, go: () => void) {
    // 非同步指令載入期間訪客可能已經關掉（或正在關掉）終端機，或另一個指令已經在前往；這時不再移動頁面。
    if (!dialog.open || closing || leaving) return
    leaving = true
    departed = true
    forget?.()
    forget = undefined
    if (coarse.matches) {
      window.setTimeout(() => {
        void dismiss().then(go)
      }, TIME.leave)
      return
    }
    const act = () => {
      leaving = false
      landed = target ?? undefined
      go()
      // 頁內連結會把焦點移出輸入列。
      if (docked) input.focus({ preventScroll: true })
    }
    if (docked) return act()
    docking = dock().then(() => {
      // 轉場途中被關掉或展開時不再移動頁面。
      if (docked && !closing) act()
      else leaving = false
    })
  }

  /** 以一般的頁內連結前往。 */
  function follow(hash: string) {
    const link = element('a')
    link.href = hash
    link.click()
  }

  function leave(hash: string) {
    depart(document.querySelector<HTMLElement>(hash), () => follow(hash))
  }

  function run(raw: string) {
    const [first, ...args] = raw.trim().split(/\s+/).filter(Boolean)
    if (first === undefined) return
    const name = first.toLowerCase()
    if (INSTALLERS.has(name) || (name === 'git' && args[0] === 'clone')) return install(raw.trim())
    if (Object.hasOwn(EDITORS, name)) {
      say(copy.hidden[EDITORS[name as keyof typeof EDITORS]])
      return unlock('editor')
    }
    switch (name) {
      case 'help':
        return help()
      case 'ls':
        return list(args)
      case 'cd':
        return change(args)
      case 'whoami':
        say(copy.whoami[0])
        return say(copy.whoami[1], 'muted')
      case 'contact':
        return contact()
      case 'cat':
        return read(args)
      case 'ghost':
        if (args.length) return background(commandGhost(args))
        summon()
        return say(copy.ghost, 'muted')
      case 'feed': {
        const card = projects().find((project) => project.name === copy.feedProject)
        say(copy.feed)
        if (card) leave(`#${card.id}`)
        return
      }
      case 'git':
        return args[0] === 'log' ? gitLog() : say(copy.git.other)
      case 'clear':
        ++testRun
        return log.replaceChildren()
      case 'exit':
      case 'logout':
        return void dismiss()
      case 'pwd':
        return say(copy.pwd)
      case 'sudo':
        milestone('sudo')
        return say(copy.sudo)
      case 'rm':
        milestone('rm')
        return say(copy.rm)
      case 'sky':
        return background(sky(args[0]))
      case 'moon':
        return background(moon())
      case 'open':
        return openProject(args.join(' '))
      case 'flow':
        return flow(args[0]?.toLowerCase())
      case 'neofetch':
        return neofetch()
      case 'man':
        return manual(args[0])
      case 'history':
        return history()
      case 'date':
        return background(date())
      case 'tour':
        return startTour()
      case 'test':
        return test()
      case 'ghostsay':
        return ghostsay(raw.trim().slice(first.length).trim())
      case 'claude':
      case 'codex':
        say(copy.hidden[name])
        return unlock(name)
      case 'achievements':
        return achievements()
      default:
        return say(copy.unknown(first))
    }
  }

  // —— F 批：操控網站 ——

  /** 非同步指令的輸出：印完後捲到最後一行，停靠時放不下就展開。 */
  const print = (write: () => void) => {
    write()
    stretch()
    scrollEnd()
  }

  /** 非同步指令：動態載入失敗（例如頁面開著時網站剛好重新部署）時回一句，終端機照常可用。 */
  const background = (task: Promise<unknown>) => {
    work = task.catch(() => print(() => say(copy.loadFailed, 'muted')))
  }

  const placeName = (atTaichung: boolean) => (atTaichung ? copy.places.taichung : copy.places.device)

  async function sky(text = '') {
    const action = SKY_ACTIONS.find((candidate) => candidate === text.toLowerCase())
    // 有數字的當作日期，看不懂時說明日期的寫法；其他的回用法。
    if (!action && !/\d/.test(text)) return say(copy.sky.usage)
    const { skyMeteor, skyNight, skyNow, skyOn } = await import('./almanac')
    const actions = { night: skyNight, now: skyNow, meteor: skyMeteor }
    const reply = action ? actions[action]() : skyOn(text)
    print(() => {
      switch (reply.kind) {
        case 'unavailable':
          return say(copy.sky.unavailable)
        case 'noNight':
          return say(copy.sky.noNight)
        case 'unreadable':
          return say(copy.sky.badDate(text))
        case 'outside':
          return say(copy.sky.outside(reply.from, reply.to))
        case 'still':
          return say(reduced.matches ? copy.sky.meteorStill : copy.sky.meteorPaused)
        case 'bright':
          return say(copy.sky.meteorBright)
        case 'meteor':
          say(copy.sky.meteor)
          return depart(document.querySelector<HTMLElement>('#main'), () => {
            follow('#main')
            // 流星不到一秒就結束，等首頁的名字回到畫面內才放。
            const name = document.querySelector('h1')
            if (name) forget = whenInView(name, reply.play)
          })
        default:
          say(reply.kind === 'moved' ? copy.sky.night(reply.stamp, placeName(reply.atTaichung)) : copy.sky.now)
          leave('#main')
      }
    })
  }

  function phaseName(fraction: number, waxing: boolean) {
    const names = copy.moon.names
    if (fraction < 0.03) return names.new
    if (fraction > 0.97) return names.full
    if (fraction >= 0.45 && fraction <= 0.55) return waxing ? names.firstQuarter : names.lastQuarter
    if (fraction < 0.45) return waxing ? names.waxingCrescent : names.waningCrescent
    return waxing ? names.waxingGibbous : names.waningGibbous
  }

  async function moon() {
    const { almanac } = await import('./almanac')
    const data = almanac()
    print(() => {
      if (!data) return say(copy.sky.unavailable)
      say(copy.moon.heading(placeName(data.atTaichung), data.stamp))
      say(copy.moon.phase(phaseName(data.phase, data.waxing), (100 * data.phase).toFixed(1)))
      const width = Math.max(...Object.values(copy.moon.rows).map((label) => label.length))
      for (const key of ['sunrise', 'sunset', 'moonrise', 'moonset'] as const) {
        line([[copy.moon.rows[key].padEnd(width), 'key'], '  ', data[key] ?? copy.moon.none])
      }
      say(copy.moon.note, 'muted')
    })
  }

  function openProject(query: string) {
    if (!query) return say(copy.open.usage)
    // 只剩非英數字元（例如中文）時不比對，免得空字串配上任何名稱。
    const card = !loose(query) ? undefined : Array.from(document.querySelectorAll<HTMLElement>('#projects article[data-project]')).find(
      (candidate) =>
        loose(candidate.dataset.project ?? '') === loose(query) ||
        loose(candidate.querySelector('.case-name')?.getAttribute('aria-label') ?? '') === loose(query),
    )
    if (!card?.id) return say(copy.open.missing(query))
    say(copy.open.going(card.querySelector('.case-name')?.getAttribute('aria-label') ?? card.dataset.project ?? query))
    depart(card, () => {
      follow(`#${card.id}`)
      // 到了之後打開「完整專案細節」，讓人看到它展開。
      forget = whenInView(card, () => {
        const details = card.querySelector<HTMLDetailsElement>('details.case-details')
        if (details) details.open = true
      })
    })
  }

  /** 已經啟動的貢獻格子幽靈；還沒啟動（格子沒接近過畫面）時是 undefined。 */
  async function ghostIfReady() {
    const { whenGhost } = await import('../activity/ghost')
    return Promise.race([whenGhost(), new Promise<undefined>((resolve) => window.setTimeout(resolve, 0))])
  }

  /** 前往格子；幽靈還沒啟動時等它啟動（接近畫面時 index.astro 會載入）再下指令。 */
  function toGrid(grid: HTMLElement, command: ((control: GhostControl) => unknown) | undefined) {
    depart(grid, () => {
      grid.scrollIntoView({ block: 'center' })
      if (!command) return
      void import('../activity/ghost').then(({ whenGhost }) =>
        Promise.race([whenGhost(), new Promise<undefined>((resolve) => window.setTimeout(resolve, TIME.ghostWait))]),
      )
        .then((control) => {
          if (control) command(control)
        })
        // 回應已經印出來了，載入失敗時不再補一句；幽靈維持原本的樣子。
        .catch(() => undefined)
    })
  }

  /** 找幽靈的模組，第一次 `ghost hide` 之後才有。 */
  let seek: typeof import('./hideAndSeek') | undefined

  /** `ghost hide`：終端機讓開，但不捲動頁面，捲過去就等於公布答案。 */
  async function hideGhost() {
    seek ??= await import('./hideAndSeek')
    const { hide, hidingIn } = seek
    print(() => {
      say(hidingIn() ? copy.ghostCommand.hideAgain : copy.ghostCommand.hide)
      depart(null, () =>
        hide(copy.ghostCommand.seek, () => {
          // 終端機關著時（觸控裝置）也記下來，下次開啟看得到。
          say(copy.ghostCommand.found)
          milestone('ghost')
          unlock('seeker')
          scrollEnd()
        }),
      )
    })
  }

  /** `ghost hint`：幽靈所在區塊的路徑，寫法與區塊標題上方的相同；首頁第一屏是家目錄 `~`，與 `cd ~` 相同。 */
  function hintGhost() {
    const id = seek?.hidingIn()
    const section = copy.sections.find((candidate) => candidate.id === id)
    const path = id === 'horizon' ? '~' : section && `~/${section.name}`
    say(path ? copy.ghostCommand.hint(path) : copy.ghostCommand.notHiding)
  }

  async function commandGhost(args: readonly string[]) {
    const action = args[0].toLowerCase()
    if (action === 'hide') return hideGhost()
    if (action === 'hint') return hintGhost()
    const grid = document.querySelector<HTMLElement>('.activity')
    const svg = grid?.querySelector<SVGSVGElement>('.activity-grid')
    if (action !== 'goto' && action !== 'sleep' && action !== 'wake') return say(copy.ghostCommand.usage)
    if (!grid || !svg) return say(copy.ghostCommand.noGrid)

    if (action === 'goto') {
      const text = args[1]
      if (text === undefined) return say(copy.ghostCommand.usage)
      const match = /^(\d{1,2})[/.-](\d{1,2})$/.exec(text)
      if (!match) return say(copy.ghostCommand.badDate(text))
      const month = Number(match[1])
      const date = Number(match[2])
      // 格子的日期直接從頁面上的格子解出來，範圍與幽靈看到的相同。
      const { findGridDay } = await import('../activity/ghost')
      const lookup = findGridDay(svg, month, date)
      if (!lookup) return print(() => say(copy.ghostCommand.noGrid))
      const { first, last, day } = lookup
      return print(() => {
        if (!day) {
          say(copy.ghostCommand.outside(`${first.month}/${first.date}`, `${last.month}/${last.date}`))
          return
        }
        say(copy.ghostCommand.goto(`${month}/${date}`))
        toGrid(grid, (control) => control.goto(month, date))
      })
    }

    if (reduced.matches) return say(copy.ghostCommand.still)
    const control = await ghostIfReady()
    print(() => {
      const reply = control ? (action === 'sleep' ? control.sleep() : control.wake()) : 'ok'
      if (reply === 'still') return say(copy.ghostCommand.still)
      if (action === 'sleep') say(reply === 'already' ? copy.ghostCommand.asleep : copy.ghostCommand.sleep)
      else say(reply === 'already' ? copy.ghostCommand.awake : copy.ghostCommand.wake)
      // 已經啟動的幽靈已經照做了，只要捲過去；還沒啟動的到了再下指令。
      toGrid(grid, control ? undefined : (ready) => (action === 'sleep' ? ready.sleep() : ready.wake()))
    })
  }

  function flow(action: string | undefined) {
    if (action !== 'play') return say(copy.flow.usage)
    const map = document.querySelector<HTMLElement>('.flow-map')
    const replay = document.querySelector<HTMLButtonElement>('#workflow-replay')
    if (!map || !replay) return say(copy.flow.missing)
    const still = reduced.matches
    say(still ? copy.flow.still : copy.flow.play)
    depart(map, () => {
      map.scrollIntoView({ block: 'center' })
      // 走 index.astro 既有的重播；減少動態效果時重播本來就不播放。
      if (!still) forget = whenInView(map, () => replay.click())
    })
  }

  // —— H 批：查用法、打過的指令與時間 ——

  /** `help` 列出的每一行；`man` 的內容與補完都從這裡來，說明不另外維護一份。 */
  const helpRows = [...copy.help.rows, ...copy.helpMore.groups.flatMap((group) => group.rows)] as readonly (readonly [string, string])[]
  const headOf = (row: readonly [string, string]) => row[0].split(' ')[0]
  /** 有手冊的指令名稱；`<安裝指令>` 那一行不是名稱。 */
  const documented = [...new Set(helpRows.map(headOf))].filter((name) => !name.startsWith('<'))

  /** `man`：`help` 裡屬於這個指令的每一行，加上既有的用法說明。沒列在 `help` 的（包括彩蛋）與不存在的指令回同一句。 */
  function manual(text: string | undefined) {
    if (text === undefined) return say(copy.man.usage)
    const name = text.toLowerCase()
    const found = INSTALLERS.has(name)
      ? helpRows.filter(([key]) => key.startsWith('<'))
      : helpRows.filter((row) => documented.includes(name) && headOf(row) === name)
    if (!found.length) return say(copy.man.missing(text))
    rows(found, 'term-row term-row-wide')
    const notes: Readonly<Record<string, string>> = {
      sky: copy.sky.usage,
      moon: copy.moon.note,
      open: copy.open.usage,
      ghost: copy.ghostCommand.usage,
      ghostsay: copy.ghostsay.usage,
    }
    if (Object.hasOwn(notes, name)) say(notes[name], 'muted')
  }

  /** `history`：與 ↑ ↓ 同一份，所以最後一行就是 `history` 自己。 */
  function history() {
    const width = String(past.length).length
    past.forEach((text, index) => line([[String(index + 1).padStart(width), 'muted'], `  ${text}`]))
  }

  /** `date`：裝置時區的現在；首頁天空停在別的時刻時多一行。天空的模組載入失敗時只印時間。 */
  async function date() {
    // 用短的寫法：320px 寬停靠時，連同回顯與天空那一行仍放得下，不會展開。
    const now = new Intl.DateTimeFormat(document.documentElement.lang, {
      year: 'numeric', month: 'short', day: 'numeric', weekday: 'short',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).format(new Date())
    const elsewhen = await import('./almanac').then(({ skyElsewhen }) => skyElsewhen(), () => undefined)
    print(() => {
      say(now)
      if (elsewhen) say(copy.date.sky(elsewhen.stamp, elsewhen.atTaichung), 'muted')
    })
  }

  // —— I 批：導覽 ——

  /** 導覽的五個指令，順序與 `copy.tour.steps` 相同；區塊與專案名稱取自頁面。 */
  function tourCommands() {
    const folder = copy.sections.find((section) => section.id === 'projects')?.name ?? ''
    return [`ls ${folder}`, `open ${projects()[0]?.name ?? ''}`, 'flow play', 'sky night', 'sky meteor']
  }

  /** 填進這一步的指令並全選：按 Enter 直接送出，照說明打 q（或別的指令）會取代它，不必先清除。 */
  function fillStep(command: string) {
    fill(command)
    input.select()
  }

  /** 說明目前這一步並預填指令；訪客已經開始打別的字時不蓋掉。 */
  function showStep() {
    if (!guide) return
    const { commands, at } = guide
    say(copy.tour.step(at + 1, commands.length, copy.tour.steps[at]), 'key')
    if (!input.value) fillStep(commands[at])
  }

  function startTour() {
    if (coarse.matches) return say(copy.tour.touch)
    guide = { commands: tourCommands(), at: 0 }
    showStep()
  }

  function endTour() {
    if (!guide) return
    // 還留在輸入列裡的預填指令不是訪客打的，一起收走。
    if (input.value === guide.commands[guide.at]) input.value = ''
    guide = undefined
    say(copy.tour.ended, 'muted')
  }

  /** 送出一行時由導覽先看：照預填的送出就執行並進到下一步，其他的結束導覽。不屬於導覽時回傳 false。 */
  function followTour(value: string) {
    if (!guide) return false
    const tour = guide
    const command = value.trim()
    if (!command) {
      if (!tour.waiting) fillStep(tour.commands[tour.at])
      return true
    }
    if (command === 'q') {
      endTour()
      return true
    }
    const onTrack = !tour.waiting && command.split(/\s+/).join(' ').toLowerCase() === tour.commands[tour.at]
    if (onTrack) tour.waiting = true
    else guide = undefined
    run(value)
    // 指令的輸出與停靠都結束之後才接著說，順序才對；失敗的步驟照該指令的回應印出，一樣往下走。
    void work.then(() => docking).then(() => {
      // 等待期間關掉了終端機、送出了別的指令，或重新開始了導覽。
      if (guide !== (onTrack ? tour : undefined)) return
      tour.waiting = false
      if (!onTrack) say(copy.tour.ended, 'muted')
      else if (++tour.at < tour.commands.length) showStep()
      else {
        guide = undefined
        say(copy.tour.done, 'key')
        milestone('tour')
      }
      scrollEnd()
    })
    return true
  }

  // —— F 批：工程師會想打的 ——

  function neofetch() {
    const box = element('div', 'term-fetch')
    const art = hidden(element('pre', 'term-art', copy.neofetch.art.join('\n')))
    const info = element('div', 'term-info')
    info.append(element('p', 'term-key', copy.neofetch.title), hidden(element('p', 'term-muted', '-'.repeat(copy.neofetch.title.length))))
    for (const [key, value] of copy.neofetch.rows) {
      const row = element('p')
      row.append(element('span', 'term-key', key), `: ${value}`)
      info.append(row)
    }
    const swatches = hidden(element('p', 'term-swatches'))
    for (const color of ['fg', 'muted', 'link', 'accent', 'focus', 'line']) {
      const swatch = element('span', 'term-swatch')
      swatch.style.background = `var(--color-${color})`
      swatches.append(swatch)
    }
    info.append(swatches)
    box.append(art, info)
    log.append(box)
  }

  /**
   * `cat llms.txt`、`cat humans.txt`：向同源取得建置時產生的檔案，整份放進同一個段落、以 textContent 原樣印出，
   * 與檔案逐字相同（不解析 Markdown）。內容不打包進這個模組，終端機的大小因此不隨內容增加。
   */
  async function showServed(name: string, path: string) {
    let text: string | undefined
    try {
      const response = await fetch(path)
      if (response.ok) text = await response.text()
    } catch {
      text = undefined
    }
    print(() => (text === undefined ? say(copy.cat.notLoaded(name), 'muted') : say(text)))
  }

  async function showProject(slug: string) {
    const all = await loadProjects()
    const project = all.find((candidate) => candidate.slug === slug)
    print(() => {
      if (!project) return say(copy.cat.missing(`projects/${slug}`))
      say(project.name, 'key')
      say(project.summary)
      say(copy.catProject.stack + project.stack.join(copy.listSeparator))
      // 建立在第三方作品上的專案，和卡片一樣標明出處。
      if (project.credits?.length) {
        say(copy.catProject.credits)
        for (const credit of project.credits) say(`  ${credit.label}  ${credit.href}${copy.colon}${credit.note}`)
      }
      say(copy.catProject.links)
      for (const link of project.links) say(`  ${link.label}  ${link.href}`)
    })
  }

  /**
   * 整行與某個專案的安裝指令相同時複製。指令直接讀卡片上已經渲染好的那一行（與 projects.ts 同源），
   * 剪貼簿寫入因此仍在送出指令的同一個使用者操作裡，不會因為等待下載而被瀏覽器拒絕。
   */
  function install(command: string) {
    const match = Array.from(document.querySelectorAll('#projects [data-install] code'), (code) => code.textContent ?? '').find(
      (candidate) => candidate === command,
    )
    if (!match) return say(copy.install.cannot)
    const manual = () =>
      print(() => {
        say(copy.install.manual)
        say(match, 'copy')
      })
    if (!window.isSecureContext || !navigator.clipboard?.writeText) return manual()
    navigator.clipboard.writeText(match).then(() => print(() => say(copy.install.copied(match))), manual)
  }

  function test() {
    // 結果逐項印出，一開始就展開，不在印到一半時才變大。
    expand()
    say(copy.test.heading)
    const run = ++testRun
    let failed = false
    let finish = () => {}
    background(new Promise<void>((resolve) => {
      finish = resolve
    }))
    const step = (index: number) => {
      if (run !== testRun) return finish()
      const id = checkOrder[index]
      if (id === undefined) {
        print(() => say(failed ? copy.test.someFail : copy.test.allPass, 'muted'))
        return finish()
      }
      let problems: readonly string[]
      try {
        problems = runCheck(id, copy.colon)
      } catch (error) {
        // 檢查本身出錯也算沒通過，照實印出，後面幾項照常進行。
        problems = [error instanceof Error ? error.message : String(error)]
      }
      if (problems.length) failed = true
      print(() => {
        line([problems.length ? [copy.test.fail, 'fail'] : [copy.test.pass, 'pass'], '  ', copy.test.items[id]])
        for (const problem of problems) say(`      ${problem}`, 'muted')
      })
      if (reduced.matches) step(index + 1)
      else window.setTimeout(() => step(index + 1), TIME.testStep)
    }
    step(0)
  }

  function ghostsay(text: string) {
    if (!text) return say(copy.ghostsay.usage)
    const characters = Array.from(text)
    const words = characters.slice(0, SAY_MAX).join('')
    // 對話框比停靠的高度高。
    expand()
    summon(words)
    say(copy.ghostsay.said(words), 'muted')
    if (characters.length > SAY_MAX) say(copy.ghostsay.tooLong(SAY_MAX), 'muted')
  }

  // —— F 批：藏起來的 ——

  const found = createFound()

  function unlock(egg: Egg) {
    if (!found.add(egg)) return
    say(copy.hidden.found(copy.achievements.names[egg]), 'muted')
    if (found.found.size === EGGS.length) milestone('eggs')
  }

  function achievements() {
    say(copy.achievements.heading(found.found.size, EGGS.length))
    for (const egg of EGGS) {
      say(found.found.has(egg) ? `  ${copy.achievements.names[egg]}` : `  ${copy.achievements.unknown}`, found.found.has(egg) ? undefined : 'muted')
    }
    if (!found.stored) say(copy.achievements.memoryOnly, 'muted')
  }

  // —— 輸入 ——

  /** 把指令填進輸入列，不送出。 */
  function fill(command: string) {
    input.value = command
    input.setSelectionRange(command.length, command.length)
    cursor = past.length
  }

  function recall(step: number) {
    if (!past.length) return
    if (cursor === past.length) draft = input.value
    cursor = Math.min(past.length, Math.max(0, cursor + step))
    input.value = cursor === past.length ? draft : past[cursor]
    input.setSelectionRange(input.value.length, input.value.length)
  }

  function options(command: string): readonly string[] {
    const dirs = copy.sections.map((section) => `${section.name}/`)
    const nested = projects().map((project) => `projects/${project.name}/`)
    switch (command) {
      case 'cd':
        return [...dirs, ...nested]
      case 'ls':
        return [...dirs, ...nested, copy.file, ...servedNames]
      case 'cat':
        return [copy.file, ...servedNames, ...projects().map((project) => `projects/${project.name}`)]
      case 'git':
        return ['log']
      case 'sky':
        return SKY_ACTIONS
      case 'man':
        return documented
      case 'ghost':
        return ['goto', 'sleep', 'wake', 'hide', 'hint']
      case 'flow':
        return ['play']
      case 'open':
        return projects().map((project) => project.name)
      default:
        return []
    }
  }

  /** Tab：補完指令名稱，或 `cd`、`cat`、`sky`、`man` 等指令的參數。有多個可能時補到共同的部分，再按一次列出。 */
  function complete() {
    const value = input.value
    const words = value.trimStart().split(/\s+/)
    const prefix = words.at(-1) ?? ''
    const pool = words.length === 1 ? COMMANDS : options(words[0].toLowerCase())
    const hits = pool.filter((option) => option.startsWith(prefix))
    if (!hits.length) return
    const common = hits.reduce(commonPrefix)
    if (common.length > prefix.length) {
      const done = hits.length === 1 && !common.endsWith('/')
      input.value = value.slice(0, value.length - prefix.length) + common + (done ? ' ' : '')
    } else if (hits.length > 1) {
      echo(value)
      names(hits, 'dir')
      scrollEnd()
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (leaving) return
    const value = input.value
    input.value = ''
    lastEcho = echo(value)
    departed = false
    if (value.trim() && past.at(-1) !== value) past.push(value)
    cursor = past.length
    draft = ''
    if (value.trim()) milestone('command')
    if (!followTour(value)) run(value)
    stretch()
    scrollEnd()
  })

  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      recall(event.key === 'ArrowUp' ? -1 : 1)
    } else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      event.preventDefault()
      complete()
    }
  })

  // 點輸出區（沒有選取文字時）回到輸入列，像真的終端機。
  screen.addEventListener('click', () => {
    if (window.getSelection()?.isCollapsed !== false) input.focus({ preventScroll: true })
  })

  // —— 開啟與關閉 ——

  const viewport = window.visualViewport
  function fit() {
    if (!viewport) return
    const atEnd = screen.scrollHeight - screen.scrollTop - screen.clientHeight < 8
    dialog.style.setProperty('--term-top', `${viewport.offsetTop}px`)
    dialog.style.setProperty('--term-left', `${viewport.offsetLeft}px`)
    dialog.style.setProperty('--term-width', `${viewport.width}px`)
    dialog.style.setProperty('--term-height', `${viewport.height}px`)
    if (atEnd) scrollEnd()
  }

  // —— 停靠與展開 ——

  /**
   * 在停靠與完整大小之間切換。modal 與否只能在開啟時決定，所以關掉後立刻以另一種方式再開；
   * 兩步在同一個工作裡完成，畫面上沒有中間狀態，記錄與輸入到一半的字都留著。
   */
  function swap(next: boolean) {
    for (const animation of entering) animation.cancel()
    entering = []
    const from = frame.getBoundingClientRect()
    dialog.close()
    // 對話框會記住開啟當下的焦點並在關閉時還回去；清掉它，關閉後的焦點一律由 settle() 決定。
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    docked = next
    dialog.toggleAttribute('data-docked', next)
    if (next) dialog.show()
    else dialog.showModal()
    input.focus({ preventScroll: true })
    scrollEnd()
    if (reduced.matches) return Promise.resolve()

    // 視窗從原本的位置與大小變成新的。停靠時 backdrop 已經消失，以同色的陰影接著淡出，頁面不會突然變亮。
    const to = frame.getBoundingClientRect()
    const box = (rect: DOMRect): Keyframe => ({
      position: 'fixed',
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    })
    const shade = (alpha: number) => ({ boxShadow: `0 0 0 100vmax rgb(4 6 9 / ${alpha})` })
    const timing = { duration: TIME.dock, easing: EASE_OUT } as const
    const move = frame.animate(
      next ? [{ ...box(from), ...shade(0.62) }, { ...box(to), ...shade(0) }] : [box(from), box(to)],
      timing,
    )
    entering = [move]
    if (!next) {
      try {
        entering.push(dialog.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, pseudoElement: '::backdrop' }))
      } catch {
        // 不支援為 ::backdrop 播放動畫時只移動視窗。
      }
    }
    // 高度逐格改變，輸入列要一直留在畫面內。
    const stayAtEnd = () => {
      scrollEnd()
      if (move.playState === 'running') requestAnimationFrame(stayAtEnd)
    }
    stayAtEnd()
    // 與關閉相同：沒有影格可前進時，超過預定時間就繼續。
    return Promise.race([
      move.finished.then(() => undefined, () => undefined),
      new Promise<void>((resolve) => window.setTimeout(resolve, TIME.dock + 60)),
    ])
  }

  const dock = () => swap(true)

  function expand() {
    if (docked && dialog.open && !closing) void swap(false)
  }

  /**
   * 停靠時，最近一個指令連同輸出放不進畫面就回到完整大小。
   * 操控頁面的指令除外；較慢的輸出到達時焦點已經移到頁面上也除外，免得訪客操作到一半頁面突然不能用。
   */
  function stretch() {
    if (!docked || departed || !lastEcho?.isConnected || !dialog.contains(document.activeElement)) return
    if (form.getBoundingClientRect().bottom - lastEcho.getBoundingClientRect().top > screen.clientHeight) expand()
  }

  /** 關閉後的收尾：停止追蹤可見區域、收起幽靈，焦點回到開啟前的元素，或指令前往的地方。 */
  function settle() {
    if (settled) return
    settled = true
    leaving = false
    endTour()
    docked = false
    dialog.removeAttribute('data-docked')
    viewport?.removeEventListener('resize', fit)
    viewport?.removeEventListener('scroll', fit)
    for (const animation of entering) animation.cancel()
    entering = []
    ghostRun?.cancel()
    bubbleRun?.cancel()
    window.clearTimeout(ghostTimer)
    if (ghost) delete ghost.dataset.still
    if (bubble) bubble.hidden = true
    const target = opener
    const place = landed
    opener = null
    landed = undefined
    // 訪客已經在操作頁面時，焦點留在原地。
    if (document.activeElement && document.activeElement !== document.body) return
    if (place?.isConnected) startFrom(place)
    else if (target instanceof HTMLElement && target !== document.body && target.isConnected) {
      target.focus({ preventScroll: true })
    }
  }

  function dismiss(): Promise<void> {
    if (!dialog.open) return Promise.resolve()
    closing ??= (async () => {
      const motion = !reduced.matches
      const modal = !docked
      const exits: Animation[] = []
      if (motion) {
        for (const animation of entering) animation.cancel()
        entering = []
        const timing = { duration: TIME.close, easing: 'ease-in', fill: 'forwards' } as const
        exits.push(
          frame.animate(
            [
              { opacity: 1, transform: 'none' },
              { opacity: 0, transform: modal ? 'translateY(0.25rem) scale(0.985)' : 'translateY(100%)' },
            ],
            timing,
          ),
        )
        try {
          if (modal) exits.push(dialog.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, pseudoElement: '::backdrop' }))
        } catch {
          // 不支援為 ::backdrop 播放動畫時只淡出視窗。
        }
        // 瀏覽器沒有產生影格（例如分頁在背景）時動畫不會前進；超過預定時間就直接關閉。
        await Promise.race([
          Promise.allSettled(exits.map((animation) => animation.finished)),
          new Promise((resolve) => window.setTimeout(resolve, TIME.close + 60)),
        ])
      }
      // 先移開焦點，再關閉：對話框不會把焦點還給舊的元素，由 settle() 決定。
      if (dialog.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
      dialog.close()
      for (const animation of exits) animation.cancel()
      settle()
    })().finally(() => {
      closing = undefined
    })
    return closing
  }

  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.isComposing) return
    // 自己處理 Esc：播放關閉的動作，也不讓首頁觀測面板的 Esc 一起收起面板。
    event.preventDefault()
    event.stopPropagation()
    void dismiss()
  })
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    void dismiss()
  })
  // 停靠時焦點可能在頁面上，Esc 一樣關閉終端機。首頁觀測面板開著時先讓它收起面板，
  // 所以在 capture 階段看它的狀態，不受監聽順序影響。
  document.addEventListener('keydown', (event) => {
    if (!docked || event.key !== 'Escape' || event.isComposing || dialog.contains(event.target as Node)) return
    if (document.querySelector('#profile-sky[aria-expanded="true"]')) return
    void dismiss()
  }, { capture: true })
  // 瀏覽器沒讓我們攔下而直接關閉時，照樣收尾。停靠與展開時的關閉會立刻再開啟，不算。
  dialog.addEventListener('close', () => {
    if (!dialog.open) settle()
  })
  close.addEventListener('click', () => void dismiss())
  grow.addEventListener('click', expand)

  // 點視窗外（按下與放開都在視窗外）關閉；在輸入列按下、拖到外面放開不算。
  let pressedOutside = false
  dialog.addEventListener('pointerdown', (event) => {
    pressedOutside = !docked && event.target === dialog
  })
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && pressedOutside) void dismiss()
    pressedOutside = false
  })

  say(copy.welcome[0])
  say(coarse.matches ? copy.welcomeTouch : copy.welcome[1], 'muted')

  return {
    open(from: Element | null, command?: string) {
      // 從帶指令的入口開啟時，把指令填進輸入列，由訪客自己按 Enter 送出。
      if (command !== undefined) {
        fill(command)
      }
      if (dialog.open) {
        // 停靠時從頁面回到輸入列：之後關閉就回到剛才的元素。
        if (from instanceof HTMLElement && from !== document.body && !dialog.contains(from)) {
          opener = from
          landed = undefined
        }
        input.focus({ preventScroll: true })
        return
      }
      opener = from
      settled = false
      leaving = false
      fit()
      viewport?.addEventListener('resize', fit)
      viewport?.addEventListener('scroll', fit)
      dialog.showModal()
      milestone('opened')
      input.focus({ preventScroll: true })
      scrollEnd()
      if (reduced.matches) return
      const timing = { duration: TIME.open, easing: EASE_OUT } as const
      entering = [
        frame.animate(
          [{ opacity: 0, transform: 'translateY(0.5rem) scale(0.98)' }, { opacity: 1, transform: 'none' }],
          timing,
        ),
      ]
      try {
        entering.push(dialog.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, pseudoElement: '::backdrop' }))
      } catch {
        // 同上：只播放視窗的部分。
      }
    },
  }
}

let view: ReturnType<typeof build> | undefined

/**
 * 開啟終端機；`opener` 是開啟前的焦點，關閉時焦點回到這裡。`text` 是頁面語言的文字，第一次開啟時採用。
 * `command` 是預先填進輸入列的指令（不送出）。
 */
export function openTerminal(opener: Element | null, text: TerminalText, command?: string) {
  if (!view) {
    copy = text
    view = build()
  }
  view.open(opener, command)
}
