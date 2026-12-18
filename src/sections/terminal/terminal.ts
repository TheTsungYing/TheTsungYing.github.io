/**
 * 隱藏的終端機本體。launcher.ts 在訪客第一次開啟時才動態載入這個模組（連同 terminal.css 與文字資料）。
 *
 * - 以 `<dialog>` 的 showModal 開在最上層，不改變頁面高度；開啟時頁面其他部分不可操作。
 *   視窗依 visualViewport 擺放，手機鍵盤彈出時跟著可見區域縮小，輸入列留在畫面內。
 * - Esc、`exit`、標題列的關閉按鈕或點視窗外關閉，焦點回到開啟前的元素。
 *   `cd`、`feed` 先關閉再以一般的頁內連結前往目標，網址、捲動與焦點起點都沿用瀏覽器原生的行為。
 * - 輸入與輸出一律是純文字（textContent），不解讀 HTML、不執行、不連網。
 * - 開啟與關閉各在 200ms 內播完；偏好減少動態效果時直接出現與消失，幽靈不移動。
 * - 文字在 src/data/terminal.ts。`ls` 的區塊來自 `site.sectionPaths`，區塊的 key 就是頁面上該區塊的 id；
 *   主要專案從頁面上的 `article[data-project]` 讀取，錨點 id 是建置時由 projectAnchorId 產生的那一個。
 */
import { terminal as copy } from '../../data/terminal'
// 以字串匯入、建立終端機時才插入頁面：直接匯入的話，Astro 會把它併進首頁一開始就載入的樣式。
import styles from './terminal.css?inline'

/** 時間（毫秒）。 */
const TIME = {
  open: 160,
  close: 120,
  /** `cd`、`feed` 送出後先讓指令停留在畫面上這麼久，再關閉並前往。 */
  leave: 260,
  /** 幽靈探頭一次的總時間；減少動態效果時靜止顯示的時間。 */
  ghost: 1800,
  ghostStill: 1400,
} as const

/** 輸出最多保留的行數，超過時移除最舊的。 */
const MAX_LINES = 400
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
const COMMANDS = ['help', 'ls', 'cd', 'whoami', 'cat', 'ghost', 'feed', 'git', 'clear', 'exit', 'pwd'] as const

/** 幽靈從視窗下緣探出頭、左右晃一下、再縮回去。只動 transform。 */
const PEEK: Keyframe[] = [
  { offset: 0, transform: 'translateY(105%) rotate(6deg)', easing: EASE_OUT },
  { offset: 0.3, transform: 'translateY(12%) rotate(-4deg)', easing: 'ease-in-out' },
  { offset: 0.46, transform: 'translateY(16%) rotate(3deg)', easing: 'ease-in-out' },
  { offset: 0.68, transform: 'translateY(14%) rotate(0deg)', easing: 'cubic-bezier(0.5, 0, 0.75, 0)' },
  { offset: 1, transform: 'translateY(105%) rotate(6deg)' },
]

type Tone = 'muted' | 'dir' | 'key'
type Segment = string | readonly [text: string, tone: Tone]

type Place =
  | { readonly kind: 'home' | 'outside' | 'file' | 'missing' }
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

/** 把 `cd`、`ls`、`cat` 的參數對應到頁面上的位置。只有一層區塊，`projects` 底下多一層專案。 */
function resolve(path: string): Place {
  if (['~', '~/', '.', './'].includes(path)) return { kind: 'home' }
  if (path.startsWith('..') || path.startsWith('/')) return { kind: 'outside' }
  const clean = path.replace(/^~\//, '').replace(/^\.\//, '').replace(/\/+$/, '')
  if (clean === copy.file) return { kind: 'file' }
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

  document.head.append(element('style', undefined, styles))

  const dialog = element('dialog', 'term')
  dialog.setAttribute('aria-label', copy.name)
  const frame = element('div', 'term-window')
  const bar = element('div', 'term-bar')
  const close = element('button', 'term-close')
  close.type = 'button'
  close.setAttribute('aria-label', copy.closeLabel)
  close.append(hidden(element('span', undefined, '×')))
  bar.append(hidden(element('span', 'term-dots')), hidden(element('span', 'term-title', copy.title)), close)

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
  let leaving = false
  let entering: Animation[] = []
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

  function help() {
    say(copy.help.heading)
    for (const [key, text] of copy.help.rows) {
      const row = element('p', 'term-row')
      row.append(element('span', 'term-key', key), element('span', undefined, text))
      log.append(row)
    }
    say(copy.help.footer, 'muted')
  }

  function list(args: readonly string[]) {
    const path = args.find((arg) => !arg.startsWith('-'))
    const place = path === undefined ? ({ kind: 'home' } as const) : resolve(path)
    switch (place.kind) {
      case 'home':
        line([
          ...copy.sections.flatMap((section) => [[`${section.name}/`, 'dir'] as const, '  ']),
          copy.file,
        ])
        return
      case 'file':
        say(copy.file)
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
    const place = resolve(path)
    if (place.kind === 'file') return copy.cat.ghost.forEach((text) => say(text))
    if (place.kind === 'home' || place.kind === 'section' || place.kind === 'project') {
      return say(copy.cat.directory(path))
    }
    return say(copy.cat.missing(path))
  }

  function gitLog() {
    say(copy.git.head, 'key')
    for (const text of copy.git.footer) say(`    ${text}`)
    say(copy.git.tail, 'muted')
  }

  let ghost: HTMLImageElement | undefined
  let ghostRun: Animation | undefined
  let ghostTimer = 0
  function summon() {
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
    if (reduced.matches) {
      img.dataset.still = ''
      ghostTimer = window.setTimeout(() => delete img.dataset.still, TIME.ghostStill)
      return
    }
    delete img.dataset.still
    ghostRun = img.animate(PEEK, { duration: TIME.ghost })
  }

  /** 讓指令在畫面上停一下，關閉後以一般的頁內連結前往。 */
  function leave(hash: string) {
    leaving = true
    window.setTimeout(() => {
      void dismiss().then(() => {
        const link = element('a')
        link.href = hash
        link.click()
      })
    }, TIME.leave)
  }

  function run(raw: string) {
    const [first, ...args] = raw.trim().split(/\s+/).filter(Boolean)
    if (first === undefined) return
    switch (first.toLowerCase()) {
      case 'help':
        return help()
      case 'ls':
        return list(args)
      case 'cd':
        return change(args)
      case 'whoami':
        say(copy.whoami[0])
        return say(copy.whoami[1], 'muted')
      case 'cat':
        return read(args)
      case 'ghost':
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
        return log.replaceChildren()
      case 'exit':
      case 'logout':
        return void dismiss()
      case 'pwd':
        return say(copy.pwd)
      case 'sudo':
        return say(copy.sudo)
      case 'rm':
        return say(copy.rm)
      default:
        return say(copy.unknown(first))
    }
  }

  // —— 輸入 ——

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
        return [...dirs, ...nested, copy.file]
      case 'cat':
        return [copy.file]
      case 'git':
        return ['log']
      default:
        return []
    }
  }

  /** Tab：補完指令名稱，或 `cd`、`ls`、`cat`、`git` 的參數。有多個可能時補到共同的部分，再按一次列出。 */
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
    echo(value)
    if (value.trim() && past.at(-1) !== value) past.push(value)
    cursor = past.length
    draft = ''
    run(value)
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

  /** 關閉後的收尾：停止追蹤可見區域、收起幽靈、焦點回到開啟前的元素。 */
  function settle() {
    if (settled) return
    settled = true
    leaving = false
    viewport?.removeEventListener('resize', fit)
    viewport?.removeEventListener('scroll', fit)
    for (const animation of entering) animation.cancel()
    entering = []
    ghostRun?.cancel()
    window.clearTimeout(ghostTimer)
    if (ghost) delete ghost.dataset.still
    const target = opener
    opener = null
    if (target instanceof HTMLElement && target !== document.body && target.isConnected) {
      target.focus({ preventScroll: true })
    }
  }

  function dismiss(): Promise<void> {
    if (!dialog.open) return Promise.resolve()
    closing ??= (async () => {
      const motion = !reduced.matches
      const exits: Animation[] = []
      if (motion) {
        for (const animation of entering) animation.cancel()
        entering = []
        const timing = { duration: TIME.close, easing: 'ease-in', fill: 'forwards' } as const
        exits.push(
          frame.animate(
            [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(0.25rem) scale(0.985)' }],
            timing,
          ),
        )
        try {
          exits.push(dialog.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, pseudoElement: '::backdrop' }))
        } catch {
          // 不支援為 ::backdrop 播放動畫時只淡出視窗。
        }
        // 瀏覽器沒有產生影格（例如分頁在背景）時動畫不會前進；超過預定時間就直接關閉。
        await Promise.race([
          Promise.allSettled(exits.map((animation) => animation.finished)),
          new Promise((resolve) => window.setTimeout(resolve, TIME.close + 60)),
        ])
      }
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
  // 瀏覽器沒讓我們攔下而直接關閉時，照樣收尾。
  dialog.addEventListener('close', settle)
  close.addEventListener('click', () => void dismiss())

  // 點視窗外（按下與放開都在視窗外）關閉；在輸入列按下、拖到外面放開不算。
  let pressedOutside = false
  dialog.addEventListener('pointerdown', (event) => {
    pressedOutside = event.target === dialog
  })
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && pressedOutside) void dismiss()
    pressedOutside = false
  })

  say(copy.welcome[0])
  say(copy.welcome[1], 'muted')

  return {
    open(from: Element | null) {
      if (dialog.open) {
        input.focus({ preventScroll: true })
        return
      }
      opener = from
      settled = false
      fit()
      viewport?.addEventListener('resize', fit)
      viewport?.addEventListener('scroll', fit)
      dialog.showModal()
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

/** 開啟終端機；`opener` 是開啟前的焦點，關閉時焦點回到這裡。 */
export function openTerminal(opener: Element | null) {
  view ??= build()
  view.open(opener)
}
