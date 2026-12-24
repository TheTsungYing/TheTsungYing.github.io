/**
 * 天空原型的延續層：首頁以下固定在畫面後方的一片夜空。
 * 捲動位置對應入夜到黎明的時間；月亮帶著當下的月相待在右側留白，隨捲動緩慢西沉，
 * 頁尾的地平線出現第一道曙光。
 * 停在首頁時於閒置時間預先建立（著色器編譯、貼圖上傳、量測版面、第一次繪製），先不顯示；
 * 捲向首頁以下（shown 完成）時才接上，捲動途中不做初始化。建立失敗（沒有 WebGL 2）時維持原本的純色底。
 */
import night from './night.frag?raw'
import type { Sky } from './controls'
import { createNightSurface, globe } from './render'
import type { NightFrame } from './render'
import { scene, terminator, viewport } from './sky'
import type { View } from './sky'

type Block = { top: number; bottom: number; left: number; right: number }

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
function smooth(from: number, to: number, value: number) {
  const x = clamp((value - from) / (to - from))
  return x * x * (3 - 2 * x)
}
const rad = Math.PI / 180
const epoch = Date.parse('2026-12-14T16:50:00+08:00')
// 文字範圍內延續層的最高相對亮度。muted 文字（#9da7b3）在此亮度上仍有 5.1:1，track 線條 3.1:1。
const cap = .033
// 月亮與最寬內容欄、畫面右緣之間至少保留的距離。放不下時不顯示月亮，不放在文字後面。
const clearance = 16

export async function startNight(sky: Sky, hero: HTMLElement, shown: Promise<void>) {
  const canvas = document.createElement('canvas')
  canvas.className = 'night-sky'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.pending = ''
  document.body.append(canvas)
  let surface: Awaited<ReturnType<typeof createNightSurface>>
  try {
    surface = await createNightSurface(canvas, night)
  } catch {
    canvas.remove()
    return
  }
  const root = document.documentElement
  const stage = hero.querySelector<HTMLElement>('.stage')!
  const header = document.querySelector<HTMLElement>('.sky-header')
  const footer = document.querySelector<HTMLElement>('body > footer')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sources = [
    hero.querySelector('.sky-intro'),
    ...document.querySelectorAll('#main > section:not(#horizon)'),
    footer,
  ].filter((node): node is Element => Boolean(node))

  let blocks: Block[] = []
  // 全頁最寬的內容欄右緣。月亮的水平位置只由版面決定，不隨當下可見的區塊改變。
  let contentRight = 0
  let footerPad = 0
  let view: View | undefined
  let earth: ReturnType<typeof globe> | undefined
  let earthKey = ''
  let frame = 0
  let last = 0
  // 平滑後的時間進度；月亮的高度也由它決定。
  const state = { q: -1 }

  // 每個區塊中帶文字或圖形的元素所佔的範圍，以文件座標記錄；捲動時只做比較。
  function measure() {
    const y = window.scrollY
    blocks = sources.flatMap((source) => {
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
      for (const node of source.querySelectorAll('*')) {
        const owns = node instanceof SVGSVGElement
          ? !node.parentElement?.closest('svg')
          : !node.closest('svg') && Array.from(node.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim())
        if (!owns) continue
        // 收合的 details 內容看不見，但仍量得到位置，會蓋到下方的區塊與頁尾。
        if (!node.closest('summary') && node.closest('details:not([open])')) continue
        const rect = node.getBoundingClientRect()
        if (!rect.width || !rect.height) continue
        left = Math.min(left, rect.left)
        right = Math.max(right, rect.right)
        top = Math.min(top, rect.top + y)
        bottom = Math.max(bottom, rect.bottom + y)
      }
      return left < right ? [{ top, bottom, left, right }] : []
    })
    contentRight = Math.max(0, ...blocks.map((block) => block.right))
    footerPad = footer ? parseFloat(getComputedStyle(footer).paddingBottom) : 0
    queue()
  }

  function compose(now: number): { next: NightFrame; settled: boolean } | undefined {
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (!width || !height) return
    if (!view || view.width !== width) view = viewport(width)
    const site = sky.site()
    const key = width + ',' + site.latitude + ',' + site.longitude
    if (key !== earthKey) {
      earthKey = key
      earth = globe(view, site)
    }
    const y = window.scrollY
    const max = root.scrollHeight - window.innerHeight
    const heroBottom = hero.getBoundingClientRect().bottom
    const start = Math.min((stage.getBoundingClientRect().bottom + y) * .9, max - 1)
    const still = reduced.matches
    const q = still ? 1 : clamp((y - start) / (max - start))

    // 每個區塊各自的文字範圍。區塊之間的空隙不算文字範圍，銀河可以在那裡完整呈現。
    const veils: NightFrame['veils'] = []
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    for (const block of blocks) {
      if (block.bottom <= y || block.top >= y + height) continue
      veils.push([block.left, block.right, block.top - y, block.bottom - y])
      left = Math.min(left, block.left)
      right = Math.max(right, block.right)
      top = Math.min(top, block.top - y)
      bottom = Math.max(bottom, block.bottom - y)
    }

    const r = 26.5 * view.scale
    const first = state.q < 0
    const k = first || still || sky.still() ? 1 : 1 - Math.exp(-(now - last) / 240)
    last = now
    state.q += (q - state.q) * k
    const settled = Math.abs(q - state.q) < 1e-4

    const span = sky.night()
    const moment = span ? span.night(state.q) : +sky.instant()
    const data = scene(new Date(moment), site, view)
    const { sun } = data

    // 地平線跟著頁尾移動，不加緩衝，與頁尾內容保持同一個位置。
    const limb = footer ? footer.getBoundingClientRect().bottom - footerPad * .6 : height + 4000
    const headerBottom = Math.max(header?.getBoundingClientRect().bottom ?? 0, 56)

    // 月亮固定在右側留白的中央，整頁只從頁首下方緩慢降到畫面高度的六成，接到頁尾的曙光。
    const room = width - contentRight
    const fits = room >= 2 * (r + clearance)
    const x = contentRight + room / 2
    const high = Math.max(headerBottom + r + 24, height * .18)
    const mY = high + (height * .6 - high) * state.q
    // 越接近黎明越低，月色隨高度轉暖。
    const altitude = 48 - 36 * state.q
    // 保險：月亮的範圍若與畫面上的文字範圍重疊，就不顯示。
    const clear = left >= right || x - r - clearance >= right || x + r + clearance <= left
      || mY - r >= bottom || mY + r <= top
    const fade = smooth(height * .55, height * .12, heroBottom) * (fits && clear ? 1 : 0)

    const sunX = view.bearing(sun.az).x
    // 亮側方向：真實的太陽方向，投影到畫面上這顆月亮所代表的天空位置（偏西南、隨捲動降低）。
    // 不經畫面投影，太陽在午夜前後繞過天底時不會翻面；位置固定在天空中，不會遇到天頂或天底
    // 的不連續（以真實月球位置計算時，月球接近天頂或天底的夜晚會翻轉）。方位 200° 是全年
    // 逐夜掃描中單步轉動最小的選擇。
    const light = terminator(sun, { az: 200, alt: altitude })

    const elapsed = moment - epoch
    const next: NightFrame = {
      width,
      height,
      ground: [view.radius, limb + view.radius],
      sol: [sunX, limb + 40, sun.alt],
      inField: !sun.above && Math.abs(sun.az - 180) <= 130,
      scale: view.scale,
      luna: [x, mY, altitude, r],
      rot: [data.lib.elon * rad, data.lib.elat * rad, 0, data.phase],
      light,
      globe: [earth!.lon, earth!.lat, data.longitude, data.latitude],
      spin: elapsed / 86164090 % 1,
      drift: elapsed / 2592000000 % 1,
      band: [1.2, -.55 + .6 * state.q],
      veils,
      lunar: [fade, 1, cap, smooth(.8, 1, state.q)],
      quality: sky.quality(),
    }
    return { next, settled }
  }

  function render(now: number) {
    frame = 0
    // 首頁仍蓋滿畫面時不需要繪製。
    if (hero.getBoundingClientRect().bottom >= window.innerHeight) {
      state.q = -1
      return
    }
    const composed = compose(now)
    if (!composed) return
    surface.draw(composed.next)
    // 量測用：最近一幀月亮的位置與亮側方向，檢查是否落在文字後面、亮側是否連續轉動。
    const [x, mY, , r] = composed.next.luna
    Object.assign(canvas, { moon: { x, y: mY, r, light: composed.next.light, q: state.q, shown: composed.next.lunar[0] > 0 } })
    if (!composed.settled) queue()
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(render)
  }

  // 量測用：讀回畫面上每一段文字底下最亮的像素，回傳最低的對比值。只在檢查時從主控台呼叫。
  Object.assign(canvas, {
    probe() {
      const composed = compose(performance.now())
      if (!composed) return
      surface.draw(composed.next)
      const lin = (v: number) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }
      const results: { text: string; color: string; ratio: number }[] = []
      const heroBottom = hero.getBoundingClientRect().bottom
      for (const source of sources) {
        for (const node of source.querySelectorAll<HTMLElement>('*')) {
          if (node.closest('svg') || !Array.from(node.childNodes).some((c) => c.nodeType === Node.TEXT_NODE && c.textContent?.trim())) continue
          const rect = node.getBoundingClientRect()
          if (!rect.width || rect.bottom <= Math.max(0, heroBottom) || rect.top >= window.innerHeight) continue
          // 只檢查直接落在延續層上的文字：祖先有不透明底色時略過。
          let covered = false
          for (let up: HTMLElement | null = node; up && up !== document.body; up = up.parentElement) {
            const style = getComputedStyle(up)
            const bg = style.backgroundColor
            if ((bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg)) || style.backgroundImage !== 'none') {
              covered = true
              break
            }
          }
          if (covered) continue
          const [r, g, b] = getComputedStyle(node).color.match(/[\d.]+/g)!.map(Number)
          const fg = .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b)
          const bright = surface.brightest(rect.left, Math.max(rect.top, 0), rect.right, Math.min(rect.bottom, window.innerHeight))
          results.push({ text: node.textContent!.trim().slice(0, 24), color: getComputedStyle(node).color, ratio: (fg + .05) / (bright + .05) })
        }
      }
      results.sort((a, b) => a.ratio - b.ratio)
      return { checked: results.length, worst: results.slice(0, 3) }
    },
  })

  // 預先完成第一次繪製：部分驅動程式在第一次繪製時才真正編譯著色器，放在捲動途中會讓整個畫面停住一下。
  measure()
  const warm = compose(performance.now())
  if (warm) surface.draw(warm.next)
  state.q = -1
  await shown
  root.classList.add('sky-night')
  delete canvas.dataset.pending
  new ResizeObserver(measure).observe(document.body)
  window.addEventListener('scroll', queue, { passive: true })
  window.addEventListener('resize', queue)
  reduced.addEventListener('change', queue)
  queue()
}
