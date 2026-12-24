import type { Sky } from './controls'

/** 天空原型：on 捲動時推向入夜並載入延續層；off 回到原本的放大淡出，方便對照。 */
export type SkyMode = 'on' | 'off'

/** 標語開始打字前的等待（毫秒）：載入時、像素字還沒到時最多等多久，以及訪客捲到半句停下時。 */
const TYPE_DELAY = { load: 250, font: 2000, paused: 700 }

const clamp = (value: number) => Math.min(1, Math.max(0, value))
function ease(value: number) {
  const x = clamp(value)
  return x * x * (3 - 2 * x)
}

/** 只量測排版後的字元位置。保留同一份可選取、可朗讀的原始文字。 */
function measureTagline(line: HTMLElement) {
  const bounds = line.getBoundingClientRect()
  const height = parseFloat(getComputedStyle(line).lineHeight)
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const glyphs = new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' })
  const stops: { x: number; y: number }[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const { index, segment } of glyphs.segment(node.textContent ?? '')) {
      range.setStart(node, index)
      range.setEnd(node, index + segment.length)
      const rect = range.getBoundingClientRect()
      const row = Math.round((rect.top - bounds.top) / height)
      stops.push({ x: rect.right - bounds.left, y: row * height })
    }
  }
  return stops
}

export function startScroll(root: HTMLElement, skyState: Sky, mode: SkyMode) {
  const header = document.querySelector<HTMLElement>('.sky-header')!
  const toggle = header.querySelector<HTMLButtonElement>('#profile-sky')!
  const nav = header.querySelector<HTMLElement>('nav')!
  const marker = nav.querySelector<HTMLElement>('.nav-marker')
  const sections = Array.from(
    header.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]'),
    (link) => ({
      link,
      section: document.getElementById(link.hash.slice(1))!,
    }),
  )
  const stage = root.querySelector<HTMLElement>('.stage')!
  const sky = root.querySelector<HTMLElement>('#sky')!
  const instruments = root.querySelector<HTMLElement>('#instruments')!
  const intro = root.querySelector<HTMLElement>('.sky-intro')!
  const line = intro.querySelector<HTMLElement>('.sky-tagline')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const desktop = matchMedia('(min-width: 768px)')
  let stops = measureTagline(line)
  let frame = 0,
    lastY = 0,
    movement = 0,
    typed = -1,
    fontSettled = false,
    previousZoom = -1,
    previousProgress = -1
  let tucked = false
  let current: HTMLAnchorElement | undefined
  let readProgress = 0
  let idle = 0
  let typingFrame = 0
  // 入夜進度：每一幀只逼近目標一段，太陽沿軌跡滑落而不是跳到位。
  let duskTarget = 0,
    duskShown = 0,
    duskFrame = 0,
    duskTime = 0
  const canvas = root.querySelector<HTMLCanvasElement>('#skySurface')!

  function glide(now: number) {
    const k = skyState.still() ? 1 : 1 - Math.exp(-(now - (duskTime || now - 16)) / 200)
    duskTime = now
    duskShown += (duskTarget - duskShown) * k
    if (Math.abs(duskTarget - duskShown) < 5e-4) duskShown = duskTarget
    skyState.dusk(duskShown)
    duskFrame = duskShown === duskTarget ? 0 : requestAnimationFrame(glide)
    if (!duskFrame) duskTime = 0
  }
  function setDusk(progress: number) {
    duskTarget = progress
    if (!duskFrame && duskShown !== duskTarget) duskFrame = requestAnimationFrame(glide)
  }

  function updateNavigation(y: number, active: HTMLAnchorElement | undefined, atCard: boolean) {
    const delta = y - lastY
    lastY = y
    // 反向移動後重新累計，避免觸控板和手指的小幅抖動觸發開合。
    movement = movement * delta < 0 ? delta : movement + delta
    if (desktop.matches || y < 84 || atCard || reduced.matches) tucked = false
    else if (Math.abs(movement) > 13) tucked = movement > 0
    header.classList.toggle('tucked', tucked)
    header.classList.toggle('at-project', atCard)
    header.classList.toggle('compact', desktop.matches && y > 85)
    header.classList.toggle('docked', y > 24)
    if (current !== active) {
      current?.removeAttribute('aria-current')
      active?.setAttribute('aria-current', 'location')
      // 從一個連結換到另一個時滑過去；第一次出現時直接定位在連結下方再淡入。
      const appearing = !current
      current = active
      placeMarker(appearing)
    }
  }

  /** 把目前區塊的標示放到連結底部中央。snap 時不經過滑動，用於第一次出現與版面改變。 */
  function placeMarker(snap: boolean, link = current) {
    if (!marker) return
    if (!link) {
      marker.removeAttribute('data-on')
      return
    }
    marker.toggleAttribute('data-snap', snap)
    marker.style.setProperty('--marker-x', `${link.offsetLeft + link.offsetWidth / 2}px`)
    marker.style.setProperty('--marker-y', `${link.offsetTop + link.offsetHeight}px`)
    if (snap) {
      void marker.offsetWidth
      marker.removeAttribute('data-snap')
    }
    marker.toggleAttribute('data-on', true)
  }

  // 導覽列縮合時連結的位置與字級會在轉場中改變，標示逐幀跟著；標示自己正在滑動時讓滑動接手新目標。
  let following = 0
  function follow() {
    following = 0
    if (!marker || !current) return
    const gliding = marker
      .getAnimations()
      .some((animation) => (animation as CSSTransition).transitionProperty === 'transform')
    placeMarker(!gliding)
    const moving = nav
      .getAnimations({ subtree: true })
      .some((animation) => (animation.effect as KeyframeEffect | null)?.target !== marker)
    if (moving) following = requestAnimationFrame(follow)
  }
  const track = () => {
    following ||= requestAnimationFrame(follow)
  }

  /** 只有標語逐字出現；按鈕與自介從第一次繪製起就完整顯示。 */
  function updateIntro(progress: number) {
    if (progress === previousProgress) return
    previousProgress = progress
    const count = Math.floor(clamp(progress * 1.35) * stops.length)
    if (count !== typed) {
      typed = count
      const cursor = stops[count - 1]
      line.classList.toggle('typing', count < stops.length)
      line.style.setProperty('--cursor', (cursor?.x ?? -2) + 'px')
      line.style.setProperty('--row', (cursor?.y ?? 0) + 'px')
    }
  }

  // 捲動可以加快打字。若停在半句就自動接續，讀過的內容不再收回。
  function reveal(progress: number) {
    const advanced = progress > readProgress
    readProgress = Math.max(readProgress, progress)
    updateIntro(readProgress)
    if (readProgress === 1) {
      window.clearTimeout(idle)
      cancelAnimationFrame(typingFrame)
      return
    }
    if (typingFrame) return
    // 沒有新進度的更新（天空就緒、版面重新量測）不重新計時，否則載入期間會一再延後開始。
    if (idle && progress && !advanced) return
    window.clearTimeout(idle)
    idle = 0
    if (!progress) return
    idle = window.setTimeout(() => {
      idle = 0
      const start = performance.now()
      const from = readProgress
      function finish(now: number) {
        readProgress = Math.max(readProgress, clamp(from + (now - start) / 1100))
        updateIntro(readProgress)
        typingFrame = readProgress < 1 ? requestAnimationFrame(finish) : 0
      }
      typingFrame = requestAnimationFrame(finish)
    }, window.scrollY > 0 ? TYPE_DELAY.paused : fontSettled ? TYPE_DELAY.load : TYPE_DELAY.font)
  }

  function update() {
    frame = 0
    const y = Math.max(0, window.scrollY)
    const height = window.innerHeight
    const end = stage.getBoundingClientRect().bottom + y
    const top = intro.getBoundingClientRect().top
    // 某個主要專案的開頭剛好對齊頁首下方（例如從連結跳轉過來）時，頁首加上底色。
    const atCard = Array.from(
      document.querySelectorAll('#projects article[data-project]'),
      (card) => card.getBoundingClientRect().top,
    ).some((top) => top > 68 && top < 112)
    // 最後一個目的地是頁尾的聯絡位置，下方沒有足夠的內容，無法往上捲到一般的判斷線。
    const atBottom = y + height >= document.documentElement.scrollHeight - 2
    const threshold = atBottom ? height : Math.min(height * 0.44, 280)
    let active: HTMLAnchorElement | undefined
    for (const { section, link } of sections) {
      if (section.getBoundingClientRect().top < threshold) active = link
    }
    // 從連結前往最後一區時，平滑捲動途中頁尾的天空可能加高頁面，抵達時不一定在最底端。
    // 網址指向最後一區、且它整個出現在畫面中時也算到達；只看是否完整出現，在較高的畫面上會搶走前一區。
    const last = sections.at(-1)
    if (last && location.hash === last.link.hash && last.section.getBoundingClientRect().bottom <= height)
      active = last.link
    updateNavigation(y, active, atCard)

    // 只推進背景層。觀測模式保留原投影，讓日月、標記和操作位置一致。
    const progress = instruments.hidden && !reduced.matches ? ease(y / (end * 0.9)) : 0
    // 天空原型：有 WebGL 時把時間推向入夜，取代放大淡出。沒有 WebGL 的備援維持原本的效果。
    const pushing = mode !== 'off' && skyState.ready()
    setDusk(pushing ? progress : 0)
    const zoom = pushing ? 0 : progress
    if (zoom !== previousZoom) {
      previousZoom = zoom
      sky.style.transform = zoom ? `scale(${1 + zoom * 1.28})` : ''
      sky.style.opacity = zoom ? String(1 - 0.99 * ease((zoom - 0.42) / 0.55)) : ''
    }
    const distance = Math.min(height * 0.95, top + y + 28) - top
    reveal(reduced.matches ? 1 : clamp(distance / Math.min(0.4 * height, 310)))
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(update)
  }
  const resize = new ResizeObserver(() => {
    stops = measureTagline(line)
    previousProgress = typed = -1
    queue()
  })
  resize.observe(line)
  resize.observe(root)
  // 標語用像素字。字型到達前量到的可能是備用字型的寬度，到達後重新量一次，打字的游標才會停在字的右緣。
  // 字型載入失敗時文字改用備用字型，同樣重新量。
  const tagline = getComputedStyle(line)
  // 等待也從這裡重新起算：打字途中才換字型，字寬與游標會跳一下。字型太晚到時不再等，先以備用字型打字。
  const remeasure = () => {
    fontSettled = true
    window.clearTimeout(idle)
    idle = 0
    stops = measureTagline(line)
    previousProgress = typed = -1
    queue()
  }
  void document.fonts
    .load(`${tagline.fontWeight} ${tagline.fontSize} ${tagline.fontFamily}`, line.textContent ?? '')
    .then(remeasure, remeasure)
  const sectionsObserver = new ResizeObserver(queue)
  for (const { section } of sections) sectionsObserver.observe(section)
  nav.addEventListener('transitionrun', track)
  new ResizeObserver(track).observe(nav)
  window.addEventListener('resize', queue)
  window.addEventListener('scroll', queue, { passive: true })
  window.addEventListener('pageshow', queue)
  reduced.addEventListener('change', queue)
  toggle.addEventListener('click', () => {
    if (window.scrollY > 140)
      window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' })
    queue()
  })
  new MutationObserver(queue).observe(instruments, {
    attributes: true,
    attributeFilter: ['hidden'],
  })
  // 天空建立完成（或改用備援）時重新判斷。
  new MutationObserver(queue).observe(canvas, { attributes: true, attributeFilter: ['hidden'] })
  update()

  // 延續層在停留首頁的閒置時間預先建立、先不顯示；訪客開始往下捲、且下一個區塊接近或已越過畫面時才接上。
  // 建立時有著色器編譯與貼圖上傳，放在捲動途中會和主要專案的進場搶同一段時間。
  // 以位置判斷而不用 IntersectionObserver：從導覽直接跳到頁尾時，下一個區塊不會出現在畫面中。
  const next = document.querySelector('#horizon ~ section')
  if (mode !== 'off' && next) {
    let begun = false
    let show = () => {}
    const shown = new Promise<void>((resolve) => (show = resolve))
    // 首頁天空沒有建立成功（沒有 WebGL 2）時不載入，延續層同樣無法建立。
    const begin = () => {
      if (begun || !skyState.ready()) return
      begun = true
      void import('./night').then(({ startNight }) => startNight(skyState, root, shown))
    }
    const arm = () => {
      if (!skyState.ready() || window.scrollY <= 0 || next.getBoundingClientRect().top > window.innerHeight * 1.35) return
      window.removeEventListener('scroll', arm)
      begin()
      show()
    }
    window.addEventListener('scroll', arm, { passive: true })
    arm()
    const idle = (task: () => void) => {
      if ('requestIdleCallback' in window) requestIdleCallback(task, { timeout: 3000 })
      else setTimeout(task, 1200)
    }
    // 首頁天空可能還在建立：每次閒置時檢查一次，最多等十次。
    const early = (tries: number) => idle(() => {
      begin()
      if (!begun && tries > 0) setTimeout(() => early(tries - 1), 500)
    })
    if (document.readyState === 'complete') early(10)
    else window.addEventListener('load', () => early(10), { once: true })
  }
}
