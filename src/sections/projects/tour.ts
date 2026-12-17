import { routeResults } from '../../data/exhibits'
import { demo } from './autoplay'
import { buttonsIn, clamp, element, motion, pressed } from './dom'

// examples/tsp.json 的四個城市。每列距離與可行性都由原專案驗證器回讀。
const rows = [
  { route: 'ABCDA', legs: [1, 2, 1, 4], total: 8, ok: true, verdict: routeResults.best },
  { route: 'ACBDA', legs: [3, 2, 5, 4], total: 14, ok: true, verdict: routeResults.detour },
  { route: 'ABCBA', legs: [1, 2, 2, 1], total: 6, ok: false, verdict: routeResults.missed },
]

export function mount(box: HTMLElement) {
  const buttons = buttonsIn(box, '.pick-route button')
  const art = element(box, '.tour-art')
  let active = 0,
    frame = 0
  const loc: Record<string, [number, number]> = {
    A: [0.185, 0.643],
    B: [0.35, 0.218],
    C: [0.801, 0.32],
    D: [0.681, 0.768],
  }
  function contours() {
    let d = ''
    for (const [x, y, a, b, r, count] of [
      [42, 44, 65, 35, 27, 16],
      [535, 243, 54, 44, -23, 13],
      [55, 356, 46, 43, 14, 10],
      [390, -28, 40, 23, -18, 11],
    ]) {
      let g = ''
      for (let j = 0; j < count; j++) {
        const s = 0.48 + j * 0.165,
          pts: string[] = []
        for (let k = 0; k < 94; k++) {
          let t = (k * Math.PI * 2) / 94
          let w =
            1 +
            0.085 * Math.cos(t * 3 + j * 0.023) +
            0.09 * Math.sin(t * 5 + j * 0.12) +
            0.04 * Math.sin(t * 9)
          pts.push(
            (a * w * s * Math.cos(t)).toFixed(1) + ',' + (s * b * w * Math.sin(t)).toFixed(1),
          )
        }
        g += `<path d="M${pts.join('L')}Z" stroke-opacity="${j % 5 === 0 ? 0.43 : 0.21}" />`
      }
      d += `<g transform="translate(${x} ${y}) rotate(${r})">${g}</g>`
    }
    return `<svg class="contours" aria-hidden="true" width="100%" height="100%" viewBox="0 0 600 360" preserveAspectRatio="none" fill="none" stroke="#6499a8" stroke-width=".8">${d}</svg>`
  }
  const plot = element(box, '.tour-plot')
  plot.insertAdjacentHTML('afterbegin', contours())
  function render(play = false) {
    cancelAnimationFrame(frame)
    const w = art.clientWidth,
      h = art.clientHeight
    if (!w || !h) return
    const row = rows[active],
      r = w < 390 ? 14 : 17
    const position = (c: string) => [loc[c][0] * w, loc[c][1] * h]
    const wire = (u: string, v: string) => `M${position(u)}L${position(v)}`
    const conns = ['AB', 'CD', 'BC', 'DA', 'AC', 'BD']
    const color = row.ok ? '#ffcc91' : '#ff947a'
    let glow = '',
      lines = '',
      labels = '',
      dots = ''

    for (let n = 0; n < 4; n++) {
      const a = row.route[n],
        b = row.route[n + 1]
      const [x, y] = position(a),
        [x2, y2] = position(b)
      const len = Math.hypot(x2 - x, y2 - y),
        dx = (x2 - x) / len,
        dy = (y2 - y) / len
      const offset = row.ok ? 0 : w < 380 ? 31 : 40
      const cx = (x + x2) / 2 - dy * offset,
        cy = (y + y2) / 2 + dx * offset
      const d = `M${x} ${y} Q${cx} ${cy} ${x2} ${y2}`

      glow += `<path d="${d}" stroke="${color}" stroke-width="8" opacity=".07"/>`
      lines += `<path class="traced" d="${d}" stroke="${color}" stroke-width="2" pathLength="1"/>`
      // Keep distance labels clear of the crossing on the two diagonal legs.
      const labelAt = a + b === 'AC' || a + b === 'BD' ? 0.31 : 0.5
      const tx = x + (x2 - x) * labelAt - dy * offset * 0.5,
        ty = y + (y2 - y) * labelAt + dx * offset * 0.5

      const look = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI
      const arrowAt = w < 410 ? 0.72 : 0.68
      const ax = x * (1 - arrowAt) ** 2 + cx * (2 * arrowAt * (1 - arrowAt)) + x2 * arrowAt ** 2
      const ay = y * (1 - arrowAt) ** 2 + cy * (2 * arrowAt * (1 - arrowAt)) + y2 * arrowAt ** 2
      labels += `<g class="node-label"><path d="M-6-4L1 0 -6 4" fill="none" stroke="${color}" stroke-width="2" transform="translate(${ax} ${ay}) rotate(${look})"/>
    <circle cx="${tx}" cy="${ty}" r="11" fill="#17232c" stroke="${color}" stroke-opacity=".55"/><text x="${tx}" y="${ty + 0.5}" font-weight="600" fill="${color}" font-size="13">${row.legs[n]}</text></g>`
    }
    for (const c of Object.keys(loc)) {
      const [x, y] = position(c),
        visit = row.route.includes(c),
        start = c === 'A'
      dots += `<g transform="translate(${x} ${y})"><circle r="${r + 6}" fill="${visit ? color : '#91a3ae'}" opacity=".1"/><circle r="${r}" stroke="${visit ? color : '#a1adbd'}" stroke-width="1.4" fill="${start ? color : '#131e27'}" ${visit ? '' : 'stroke-dasharray="3 3"'}/><text y="1" font-size="${r - 1}" font-weight="650" fill="${start ? '#2c2115' : '#f7f6ef'}">${c}</text></g>`
    }

    art.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="${routeResults.describe(row.route, row.legs, row.total)}" dominant-baseline="central" text-anchor="middle">
    <g fill="none" stroke-linecap="round"><path d="${conns.map((x) => wire(x[0], x[1])).join('')}" stroke="#81929f" stroke-opacity=".8" stroke-width="1.1" stroke-dasharray="3 6"/>${glow}${lines}</g>${labels}${dots}
    <circle class="route-cursor" r="4" fill="white" opacity="0"/>
   </svg>`

    if (!play || motion.matches) return
    const all = art.querySelectorAll<SVGPathElement>('.traced'),
      caps = art.querySelectorAll<SVGGElement>('.node-label'),
      cursor = element<SVGCircleElement>(art, '.route-cursor')
    const time = performance.now()
    function paint(t: number) {
      const at = clamp((t - time) / 1990) * 4
      all.forEach((line, i) => {
        const p = clamp(at - i)
        line.setAttribute('stroke-dasharray', '1')
        line.setAttribute('stroke-dashoffset', String(1 - p))
        caps[i].style.opacity = String(clamp((p - 0.38) * 3))
        if (p > 0 && p < 1) {
          const pt = line.getPointAtLength(line.getTotalLength() * p)
          cursor.setAttribute('cx', String(pt.x))
          cursor.setAttribute('cy', String(pt.y))
          cursor.setAttribute('opacity', String(Math.min(1, Math.sin(p * Math.PI) * 3)))
        }
      })
      if (at < 4 && !motion.matches) frame = requestAnimationFrame(paint)
      else {
        cursor.setAttribute('opacity', '0')
        if (motion.matches) render()
      }
    }
    paint(time)
  }
  function select(i: number) {
    active = i
    const row = rows[i]
    pressed(buttons, i)
    element(box, '.distance strong').textContent = String(row.total)
    element(box, '.visit-order').textContent = row.route.split('').join(' → ')
    const verdict = element(box, '.verdict')
    verdict.classList.toggle('miss', !row.ok)
    verdict.textContent = row.verdict
    render(true)
  }
  buttons.forEach((b, i) => (b.onclick = () => select(i)))
  element(box, '.frame-action').onclick = () => render(true)
  // 在畫面內依序示範最佳解、繞遠路、漏一站，最後回到最佳解。
  const round = demo(box, rows.length, select, 4600, [element(box, '.tour-result')])
  let width = 0,
    height = 0,
    first = true
  const resize = new ResizeObserver(() => {
    if (art.clientWidth && (width !== art.clientWidth || height !== art.clientHeight)) {
      width = art.clientWidth
      height = art.clientHeight
      render()
    }
  })
  return {
    open() {
      width = art.clientWidth
      height = art.clientHeight
      resize.observe(art)
      if (first) {
        first = false
        select(active)
        box.dataset.state = 'live'
      } else render(true)
      round.resume()
    },
    close() {
      round.pause()
      resize.disconnect()
      cancelAnimationFrame(frame)
    },
  }
}
