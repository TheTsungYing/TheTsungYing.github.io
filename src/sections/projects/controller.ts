import type { ProjectSlug } from '../../data'

interface Exhibit {
  /** 展示進入畫面：開始或接續播放。 */
  open(): void
  /** 展示離開畫面或分頁被隱藏：停止播放。 */
  close(): void
}
type View = { mount: (box: HTMLElement) => Exhibit }
const loaders: Partial<Record<ProjectSlug, () => Promise<View>>> = {
  annealbridge: () => import('./tour'),
  'ai-cad-workshop': () => import('./workshop'),
  'claude-cache-bar': () => import('./cache'),
  bettabyte: () => import('./aquarium'),
}

interface Slot {
  readonly box: HTMLElement
  readonly load: () => Promise<View>
  instance?: Exhibit
  loading?: Promise<void>
  inView: boolean
  playing: boolean
}

/**
 * 主要專案的展示不需展開，直接排在頁面上。
 *
 * 訪客開始捲動後，展示程式在舞台距離畫面一屏時於閒置時間載入並初始化，避開該專案在畫面底部進場的那段捲動；
 * 停在首頁時不載入。舞台進入畫面時還沒載入就立刻載入。舞台的空間預先保留，載入前後版面不位移。
 * 只有在畫面內的展示會播放，離開畫面或分頁被隱藏就停止。
 * 沒有 JS 或載入失敗時，舞台上留著取自展示畫面的縮圖。
 */
export function startProjects(root: HTMLElement) {
  const areas = root.querySelector<HTMLDetailsElement>('.focus-areas')
  const cards = Array.from(root.querySelectorAll<HTMLElement>('article[data-project]'))
  const slots = new Map<Element, Slot>()

  for (const card of cards) {
    const box = card.querySelector<HTMLElement>('[data-exhibit]')
    const stage = box?.querySelector('.show-stage')
    const load = loaders[card.dataset.project as ProjectSlug]
    if (box && stage && load) slots.set(stage, { box, load, inView: false, playing: false })
  }

  function sync(slot: Slot) {
    const play = slot.inView && !document.hidden
    if (!slot.instance || play === slot.playing) return
    slot.playing = play
    if (play) slot.instance.open()
    else slot.instance.close()
  }

  function prepare(slot: Slot) {
    slot.loading ??= (async () => {
      try {
        const module = await slot.load()
        slot.instance = module.mount(slot.box)
        sync(slot)
      } catch (error) {
        // 載入失敗時舞台保留縮圖，展示的操作元件隱藏。
        slot.box.dataset.state = 'failed'
        console.warn('無法載入專案展示', error)
      }
    })()
  }

  const idle = (task: () => void) => {
    if ('requestIdleCallback' in window) requestIdleCallback(task, { timeout: 800 })
    else setTimeout(task, 200)
  }
  const nearby = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        nearby.unobserve(entry.target)
        const slot = slots.get(entry.target)!
        idle(() => prepare(slot))
      }
    },
    { rootMargin: '100% 0px' },
  )
  // 舞台進入畫面中段才算在畫面內，兩個展示交界時不會同時播放太久。
  const visible = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const slot = slots.get(entry.target)!
        slot.inView = entry.isIntersecting
        if (slot.inView) prepare(slot)
        sync(slot)
      }
    },
    { rootMargin: '-18% 0px' },
  )
  for (const stage of slots.keys()) visible.observe(stage)
  const arm = () => {
    window.removeEventListener('scroll', arm)
    for (const stage of slots.keys()) nearby.observe(stage)
  }
  if (window.scrollY > 0) arm()
  else window.addEventListener('scroll', arm, { passive: true })
  document.addEventListener('visibilitychange', () => slots.forEach(sync))

  // 從「我在意的三件事」的專案連結跳轉時先收起清單，再對齊專案，避免收起後目標往上移。
  // 清單直接收起，不播收合動畫（data-instant），否則收合途中目標仍在上移，捲動會停在錯的位置。
  window.addEventListener('hashchange', () => {
    const card = cards.find((item) => '#' + item.id === location.hash)
    if (!card || !areas?.open) return
    areas.dataset.instant = ''
    areas.open = false
    card.scrollIntoView({ block: 'start' })
    requestAnimationFrame(() => requestAnimationFrame(() => delete areas.dataset.instant))
  })
}
