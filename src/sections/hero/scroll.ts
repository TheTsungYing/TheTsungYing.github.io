import type { Sky } from './controls'

/** 天空原型：on 捲動時推向入夜並載入延續層；off 回到原本的放大淡出，方便對照。 */
export type SkyMode = 'on' | 'off'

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
  const copy = intro.querySelector<HTMLElement>('.sky-copy')!
  const actions = intro.querySelector<HTMLElement>('.actions')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const desktop = matchMedia('(min-width: 768px)')
  let stops = measureTagline(line)
  let frame = 0,
    lastY = 0,
    movement = 0,
    typed = -1,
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
      current = active
    }
  }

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
    const text = ease((progress - 0.35) / 0.41)
    const links = ease((progress - 0.5) / 0.41)
    copy.style.setProperty('--reveal', String(text))
    actions.style.setProperty('--reveal', String(links))
    actions.classList.toggle('waiting', links === 0)
  }

  // 捲動可以加快打字。若停在半句就自動接續，讀過的內容不再收回。
  function reveal(progress: number) {
    readProgress = Math.max(readProgress, progress)
    updateIntro(readProgress)
    if (readProgress === 1) {
      window.clearTimeout(idle)
      cancelAnimationFrame(typingFrame)
      return
    }
    if (typingFrame) return
    window.clearTimeout(idle)
    if (!progress) return
    idle = window.setTimeout(() => {
      const start = performance.now()
      const from = readProgress
      function finish(now: number) {
        readProgress = Math.max(readProgress, clamp(from + (now - start) / 1100))
        updateIntro(readProgress)
        typingFrame = readProgress < 1 ? requestAnimationFrame(finish) : 0
      }
      typingFrame = requestAnimationFrame(finish)
    }, 700)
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
    // 最後一區較短，在頁尾可能無法往上捲到一般的判斷線。
    const atBottom = y + height >= document.documentElement.scrollHeight - 2
    const threshold = atBottom ? height : Math.min(height * 0.44, 280)
    let active: HTMLAnchorElement | undefined
    for (const { section, link } of sections) {
      if (section.getBoundingClientRect().top < threshold) active = link
    }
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
  const sectionsObserver = new ResizeObserver(queue)
  for (const { section } of sections) sectionsObserver.observe(section)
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

  // 延續層只在訪客開始往下捲、且下一個區塊接近或已越過畫面時才載入；停在首頁不載入。
  // 以位置判斷而不用 IntersectionObserver：從導覽直接跳到頁尾時，下一個區塊不會出現在畫面中。
  const next = document.querySelector('#horizon ~ section')
  if (mode !== 'off' && next) {
    const arm = () => {
      // 首頁天空沒有建立成功（沒有 WebGL 2）時不載入，延續層同樣無法建立。
      if (!skyState.ready() || window.scrollY <= 0 || next.getBoundingClientRect().top > window.innerHeight * 1.35) return
      window.removeEventListener('scroll', arm)
      void import('./night').then(({ startNight }) => startNight(skyState, root))
    }
    window.addEventListener('scroll', arm, { passive: true })
    arm()
  }
}
