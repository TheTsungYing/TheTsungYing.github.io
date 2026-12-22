import { fill, readText } from '../text'
import { demo } from './autoplay'
import { buttonsIn, clamp, element, motion, pressed } from './dom'
import { check, cities, distances, places, road, routes, shortest, visit } from './routes'
import type { City } from './routes'

/** 建置時寫進展示 data-text 的文字（Exhibit.tsx），內容見 src/data/exhibits.ts 的 routeResults。 */
export interface TourText {
  readonly best: string
  readonly matched: string
  readonly detour: string
  readonly missed: string
  readonly early: string
  readonly start: string
  readonly left: string
  readonly last: string
  readonly describe: string
  readonly joins: { readonly route: string; readonly legs: string; readonly cities: string }
  readonly replay: string
  readonly redo: string
}

export function mount(box: HTMLElement) {
  const text = readText<TourText>(box)
  const buttons = buttonsIn(box, '.pick-route button')
  const pads = buttonsIn(box, '.tour-cities button')
  const action = element<HTMLButtonElement>(box, '.frame-action')
  const art = element(box, '.tour-art')
  // 目前畫的路線。`own` 表示訪客自己排的：可能還沒排完，地圖上會標出每一段路的距離。
  let route = routes[0],
    own = false,
    frame = 0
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
  /** 畫出目前的路線；`from` 是要播放描線的第一段，省略時直接畫完。 */
  function render(from = Infinity) {
    cancelAnimationFrame(frame)
    const w = art.clientWidth,
      h = art.clientHeight
    if (!w || !h) return
    const { legs, total, done, ok } = check(route),
      r = w < 390 ? 14 : 17
    const position = (c: City) => [places[c][0] * w, places[c][1] * h]
    const conns = Object.keys(distances).map((key) => [...key] as [City, City])
    const used = legs.map((_, n) => road(route[n], route[n + 1]))
    // 來回走同一段路時畫成兩條弧線，否則會疊在一起。
    const bend = new Set(used).size < used.length ? (w < 380 ? 31 : 40) : 0
    // 兩條對角線在中間交叉，距離標在靠近 A、B 的那一側。
    const crossing = (key: string) => key === 'AC' || key === 'BD'
    const color = done && !ok ? '#ff947a' : '#ffcc91'
    let glow = '',
      lines = '',
      lengths = '',
      labels = '',
      dots = ''

    if (own) {
      for (const [a, b] of conns) {
        const key = road(a, b)
        if (used.includes(key)) continue
        const [x, y] = position(a),
          [x2, y2] = position(b),
          at = crossing(key) ? 0.31 : 0.5
        const tx = x + (x2 - x) * at,
          ty = y + (y2 - y) * at
        lengths += `<circle cx="${tx}" cy="${ty}" r="10" fill="#14202a"/><text x="${tx}" y="${ty + 0.5}" fill="#a9bac6" font-size="12.5">${distances[key]}</text>`
      }
    }
    for (let n = 0; n < legs.length; n++) {
      const a = route[n],
        b = route[n + 1]
      const [x, y] = position(a),
        [x2, y2] = position(b)
      const len = Math.hypot(x2 - x, y2 - y),
        dx = (x2 - x) / len,
        dy = (y2 - y) / len
      const cx = (x + x2) / 2 - dy * bend,
        cy = (y + y2) / 2 + dx * bend
      const d = `M${x} ${y} Q${cx} ${cy} ${x2} ${y2}`

      glow += `<path d="${d}" stroke="${color}" stroke-width="8" opacity=".07"/>`
      lines += `<path class="traced" d="${d}" stroke="${color}" stroke-width="2" pathLength="1"/>`
      const labelAt = !crossing(used[n]) ? 0.5 : a < b ? 0.31 : 0.69
      const tx = x + (x2 - x) * labelAt - dy * bend * 0.5,
        ty = y + (y2 - y) * labelAt + dx * bend * 0.5

      const look = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI
      // 箭頭避開距離標籤：反向走對角線時標籤在後半段，箭頭改放前半段。
      const arrowAt = labelAt > 0.6 ? 0.36 : w < 410 ? 0.72 : 0.68
      const ax = x * (1 - arrowAt) ** 2 + cx * (2 * arrowAt * (1 - arrowAt)) + x2 * arrowAt ** 2
      const ay = y * (1 - arrowAt) ** 2 + cy * (2 * arrowAt * (1 - arrowAt)) + y2 * arrowAt ** 2
      labels += `<g class="node-label"><path d="M-6-4L1 0 -6 4" fill="none" stroke="${color}" stroke-width="2" transform="translate(${ax} ${ay}) rotate(${look})"/>
    <circle cx="${tx}" cy="${ty}" r="11" fill="#17232c" stroke="${color}" stroke-opacity=".55"/><text x="${tx}" y="${ty + 0.5}" font-weight="600" fill="${color}" font-size="13">${legs[n]}</text></g>`
    }
    for (const c of cities) {
      const [x, y] = position(c),
        reached = route.includes(c),
        // 排完時漏掉的城市以虛線圈標出；還沒排完的只是還沒去。
        skipped = done && !reached,
        // 實心：排完的路線標起點，排到一半標目前所在的城市。
        solid = c === route[route.length - 1]
      const ring = reached || skipped ? color : '#a1adbd'
      dots += `<g transform="translate(${x} ${y})"><circle r="${r + 6}" fill="${ring}" opacity=".1"/><circle r="${r}" stroke="${ring}" stroke-width="1.4" fill="${solid ? color : '#131e27'}" ${skipped ? 'stroke-dasharray="3 3"' : ''}/><text y="1" font-size="${r - 1}" font-weight="650" fill="${solid ? '#2c2115' : '#f7f6ef'}">${c}</text></g>`
    }

    const label = legs.length
      ? fill(text.describe, { route: route.join(text.joins.route), legs: legs.join(text.joins.legs), total })
      : text.start
    art.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" dominant-baseline="central" text-anchor="middle">
    <g fill="none" stroke-linecap="round"><path d="${conns.map(([a, b]) => `M${position(a)}L${position(b)}`).join('')}" stroke="#81929f" stroke-opacity=".8" stroke-width="1.1" stroke-dasharray="3 6"/>${glow}${lines}</g><g opacity=".8">${lengths}</g>${labels}${dots}
    <circle class="route-cursor" r="4" fill="white" opacity="0"/>
   </svg>`

    if (from >= legs.length || motion.matches) return
    const all = art.querySelectorAll<SVGPathElement>('.traced'),
      caps = art.querySelectorAll<SVGGElement>('.node-label'),
      cursor = element<SVGCircleElement>(art, '.route-cursor')
    const time = performance.now()
    function paint(t: number) {
      const at = Math.min(legs.length, from + Math.max(0, t - time) / 500)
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
      if (at < legs.length && !motion.matches) frame = requestAnimationFrame(paint)
      else {
        cursor.setAttribute('opacity', '0')
        if (motion.matches) render()
      }
    }
    paint(time)
  }
  /** 檢查結果的句子；還沒排完時提示下一步。 */
  function judge({ total, done, ok, missing, again }: ReturnType<typeof check>) {
    if (!done) {
      // 起點 A 加上點過的城市，點滿四座就自動回到 A。
      const count = cities.length - route.length
      if (route.length === 1) return text.start
      return count === 1 ? text.last : fill(text.left, { count })
    }
    if (ok) return total > shortest ? fill(text.detour, { extra: total - shortest }) : own ? text.matched : text.best
    const gone = missing.join(text.joins.cities)
    return again.length
      ? fill(text.missed, { again: again.join(text.joins.cities), missing: gone })
      : fill(text.early, { missing: gone })
  }
  /** 更新說明欄與地圖上的操作，再畫出路線。 */
  function show(from: number) {
    const result = check(route)
    const slots: string[] = [...route]
    if (!result.done) slots.push(...Array<string>(cities.length - route.length).fill('?'), 'A')
    element(box, '.distance strong').textContent = String(result.total)
    element(box, '.visit-order').textContent = slots.join(' → ')
    const verdict = element(box, '.verdict')
    verdict.classList.toggle('miss', result.done && !result.ok)
    verdict.classList.toggle('todo', !result.done)
    verdict.textContent = judge(result)
    box.toggleAttribute('data-own', own)
    element(action, 'span').textContent = own ? text.redo : text.replay
    // 目前所在的城市不能再點。用 aria-disabled 而不是 disabled，鍵盤操作時焦點才不會消失。
    const here = own && !result.done ? route[route.length - 1] : undefined
    pads.forEach((pad) => pad.setAttribute('aria-disabled', String(pad.dataset.city === here)))
    render(from)
  }
  function select(i: number) {
    route = routes[i]
    own = false
    pressed(buttons, i)
    show(0)
  }
  /** 訪客自己排的路線，只描出新增的路段。 */
  function plan(next: readonly City[]) {
    if (own && next === route) return
    const known = own && !check(route).done ? route.length - 1 : 0
    route = next
    own = true
    pressed(buttons, -1)
    show(Math.min(known, next.length - 1))
  }
  buttons.forEach((b, i) => (b.onclick = () => select(i)))
  pads.forEach((pad) => (pad.onclick = () => plan(visit(own ? route : ['A'], pad.dataset.city as City))))
  action.onclick = () => (own ? plan(['A']) : render(0))
  // 在畫面內依序示範最佳解、繞遠路、漏一站，最後回到最佳解。
  const round = demo(box, routes.length, select, 4600, [element(box, '.tour-result')])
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
        select(0)
        box.dataset.state = 'live'
      } else render(own ? undefined : 0)
      round.resume()
    },
    close() {
      round.pause()
      resize.disconnect()
      cancelAnimationFrame(frame)
    },
  }
}
