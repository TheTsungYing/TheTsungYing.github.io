import { readText } from '../text'
import { demo } from './autoplay'
import { buttonsIn, clamp, element, motion, pressed } from './dom'
import { dimensions as dims, diameter as diam, gap } from './measurements'
import { meshView } from './mesh'

type Point = [number, number]
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0)
const blend = (t: number) => {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}

/** 建置時寫進展示 data-text 的文字（Exhibit.tsx）：無法顯示 3D 時的替代圖與說明，以及尺寸的單位。 */
export interface WorkshopText {
  readonly alt: string
  readonly note: string
  readonly unit: string
}

/** 觸控移動超過這個距離（像素）才判斷是旋轉模型還是捲動頁面。 */
const TOUCH_SLOP = 8

export function mount(box: HTMLElement) {
  const text = readText<WorkshopText>(box)
  const mm = ' ' + text.unit
  const wrap = element(box, '.clip-view')
  const canvas = element<HTMLCanvasElement>(wrap, 'canvas')
  const overlay = element<SVGSVGElement>(wrap, '.measurements')
  const buttons = buttonsIn(box, '.pick-size button')
  let draw: ReturnType<typeof meshView> = null
  let raf = 0,
    i = 0,
    drag: Point | null = null,
    turning = false,
    held: { yaw: number; pitch: number; free: boolean } | null = null,
    free = false,
    pinned = true,
    yaw = 0.5,
    pitch = 0.51,
    zoom = 1
  let failed = false,
    active = false,
    loading = false
  const presets = [
    [0.5, 0.51, 1],
    [0, 0, 2.68],
    [0, 0.52, 1.78],
  ]
  const rad = Math.PI / 180

  function display() {
    const w = wrap.clientWidth,
      h = wrap.clientHeight
    if (!draw || !w || !h) return
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      d = Math.cos(pitch),
      e = Math.sin(pitch)
    const r = [c, -s, 0],
      u = [s * e, c * e, d],
      v = [-s * d, -c * d, e]
    const scale = Math.min(w / 81, h / 49) * zoom
    const screen = (p: number[]): Point => [w / 2 + dot(p, r) * scale, h / 2 - dot(p, u) * scale]
    draw(w, h, scale, r, u, v, i)
    let marks = ''
    const line = (a: number[], b: number[], type = 'dim') =>
      `<path class="${type}" d="M${a} L${b}"/>`
    const label = (x: number, y: number, str: string) => {
      let width = str.length * 7.8 + 14
      x = Math.max(width / 2 + 6, Math.min(w - width / 2 - 6, x))
      return `<g transform="translate(${x} ${y})"><rect x="${-width * 0.5}" y="-11.5" width="${width}" height="23" rx="4"/><text dominant-baseline="central" text-anchor="middle">${str}</text></g>`
    }
    const dimension = (p: number[], q: number[], shift: number, txt: string) => {
      let [x, y] = screen(p),
        [a, b] = screen(q)
      const len = Math.hypot(a - x, b - y)
      const point = ([x, y]: Point, n: number): Point => [
        x + ((y0 - b) * n) / len,
        y + ((a - x0) * n) / len,
      ]
      const x0 = x,
        y0 = y
      let l = point([x, y], shift),
        t = point([a, b], shift)
      marks +=
        line([x, y], point([x, y], shift + Math.sign(shift) * 4), 'extension') +
        line([a, b], point([a, b], shift + Math.sign(shift) * 4), 'extension') +
        line(l, t, 'rule') +
        (txt ? label((l[0] + t[0]) / 2, (l[1] + t[1]) / 2, txt) : '')
    }
    if (pinned) {
      if (i === 0) {
        dimension([-30, -11, -6], [30, -11, -6], w < 410 ? 15 : 23, dims[0] + mm)
        if (w > 500 && h > 300) {
          dimension([-30, 11, -6], [-30, -11, -6], 24, dims[1] + mm)
          dimension([30, -11, -6], [30, -11, 6], 26, dims[2] + mm)
        }
      } else if (i === 1) {
        const [x, y] = screen([0, -10.5, -0.3]),
          radius = (diam * scale) / 2
        const a = [x - radius * 0.77, y + radius * 0.638],
          b = [x + radius * 0.77, y - radius * 0.638]
        const lead = [x + radius + 23, y - radius * 0.9]
        marks +=
          `<path d="M${x - radius} ${y}a${radius} ${radius} 0 0 0 ${radius * 2} 0" class="dim"/>` +
          line(a, b, 'rule') +
          line(b, lead) +
          label(lead[0] + 38, lead[1], 'Ø ' + diam.toFixed(1) + mm)
      } else {
        const shift = -Math.min(38, h * 0.111)
        dimension([-gap / 2, 0, 4.5], [gap / 2, 0, 4.5], shift, '')
        let [x, y] = screen([0, 0, 4.5])

        marks += label(x, y + shift - 16, gap.toFixed(1) + mm)
      }
    }
    overlay.innerHTML =
      `<defs><marker id="measure-dot" markerWidth="6" markerHeight="6" refX="3" refY="3"><circle cx="3" cy="3" r="2.3" fill="#ffcf8e"/></marker></defs>` +
      marks
  }

  function fallback() {
    if (failed) return
    failed = true
    draw = null
    cancelAnimationFrame(raf)
    const still = document.createElement('img')
    still.className = 'clip-still'
    still.src = '/images/projects/clip-preview.png'
    still.alt = text.alt
    still.width = 1600
    still.height = 1200
    wrap.prepend(still)
    canvas.hidden = true
    overlay.style.display = 'none'
    element(box, '.rotate-hint').hidden = element(wrap, 'button').hidden = true
    buttons.forEach((b) => (b.disabled = true))
    element(box, 'figcaption p').textContent = text.note
    box.dataset.state = 'live'
  }
  function select(k: number, animate = true) {
    i = k
    free = false
    pressed(buttons, k)
    if (!draw) return
    cancelAnimationFrame(raf)
    let [a, b, z] = presets[i]
    let delta = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw))
    const sy = yaw,
      sp = pitch,
      sz = zoom,
      start = performance.now()
    function tick(t: number) {
      const p = animate && !motion.matches ? blend((t - start) / 690) : 1
      yaw = sy + delta * p
      pitch = sp + (b - sp) * p
      zoom = sz + (z - sz) * p
      pinned = p === 1
      display()
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    tick(start)
  }
  function turn(a: number, b: number) {
    cancelAnimationFrame(raf)
    pressed(buttons, -1)
    free = true
    pinned = false
    yaw += a
    pitch = Math.max(-1.45, Math.min(1.45, pitch + b))
    zoom = 1
    display()
  }
  canvas.onpointerdown = (evt) => {
    if (!evt.isPrimary || evt.button !== 0) return
    drag = [evt.clientX, evt.clientY]
    // 觸控要先看滑動的方向，滑鼠一按下就能旋轉。
    turning = evt.pointerType === 'mouse'
    held = { yaw, pitch, free }
    canvas.setPointerCapture(evt.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    const x = e.clientX - drag[0],
      y = e.clientY - drag[1]
    if (!x && !y) return
    if (!turning) {
      if (Math.hypot(x, y) < TOUCH_SLOP) return
      // 垂直滑動是在捲動頁面，由瀏覽器接手。
      if (Math.abs(y) >= Math.abs(x)) {
        drag = null
        return
      }
      // 從這一點開始旋轉，判斷方向時移動的距離不算，模型不會跳一下。
      turning = true
      drag = [e.clientX, e.clientY]
      round.stop()
      return
    }
    drag = [e.clientX, e.clientY]
    turn(-x * 0.011, y * 0.011)
  }
  // 瀏覽器中途接手手勢（捲動、雙指縮放）時回到按下前的角度，不留下半轉的模型。
  canvas.onpointercancel = () => {
    if (!drag || !turning || !held) return
    drag = null
    if (!free) return
    if (!held.free) {
      select(i)
      return
    }
    yaw = held.yaw
    pitch = held.pitch
    display()
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) return
    e.preventDefault()
    if (e.key === 'Home') {
      select(0)
      return
    }
    turn(
      (Number(e.key === 'ArrowLeft') - Number(e.key === 'ArrowRight')) * rad * 14,
      (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')) * rad * 10,
    )
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    fallback()
  })
  // 部分觸控瀏覽器在拖曳後不會觸發 click，避免重複執行。
  function onTap(b: HTMLButtonElement, k: number) {
    let down: [number, number, number] | null = null,
      handled = -Infinity
    b.onpointerdown = (e) => {
      down = e.isPrimary && e.pointerType === 'touch' ? [e.clientX, e.clientY, e.pointerId] : null
    }
    b.onpointercancel = () => (down = null)
    b.onpointerup = (e) => {
      const p = down
      down = null
      if (!p || p[2] !== e.pointerId || Math.hypot(p[0] - e.clientX, p[1] - e.clientY) > 9) return
      if (!b.contains(document.elementFromPoint(e.clientX, e.clientY))) return
      handled = performance.now()
      select(k)
    }
    b.onclick = (e) => {
      if (e.detail === 0 || performance.now() - handled > 480) select(k)
    }
  }
  buttons.forEach(onTap)
  onTap(element<HTMLButtonElement>(wrap, 'button'), 0)
  const observer = new ResizeObserver(display)
  // 在畫面內依序示範三個量測位置，最後回到外尺寸。
  const round = demo(box, presets.length, (k) => select(k), 3400)
  async function start() {
    if (failed || loading) return
    if (!draw) {
      loading = true
      box.setAttribute('aria-busy', 'true')
      try {
        const response = await fetch('/demos/cable-clip.bin')
        if (!response.ok) throw Error(String(response.status))
        draw = meshView(canvas, await response.arrayBuffer())
        if (!draw) fallback()
      } catch {
        fallback()
      } finally {
        loading = false
        box.removeAttribute('aria-busy')
      }
    }
    if (!active || !draw) return
    yaw = 0.2
    pitch = 0.26
    zoom = 0.91
    select(i)
    box.dataset.state = 'live'
    round.resume()
  }
  return {
    open() {
      active = true
      observer.observe(wrap)
      void start()
    },
    close() {
      active = false
      round.pause()
      observer.disconnect()
      cancelAnimationFrame(raf)
    },
  }
}
