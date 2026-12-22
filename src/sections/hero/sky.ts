import {
  Atmosphere, Body, Equator, EquatorFromVector, GeoVector, Horizon, KM_PER_AU, Libration, Observer,
  Refraction, RotateVector, RotationAxis, Rotation_EQJ_EQD, Rotation_EQJ_HOR, SearchAltitude, SearchRiseSet, SiderealTime,
} from 'astronomy-engine'

export const taichung = new Observer(24.15, 120.68, 100)
export const minute = 60_000
export const rad = Math.PI / 180
const halfAngle = 130 * rad
/** 視野的邊緣：方向向量的 south 分量低於此值時在左右各 130° 之外。 */
export const limit = Math.cos(halfAngle)
export type Direction = { west: number, up: number, south: number }

export function direction(az: number, alt: number): Direction {
  const bearing = (az - 180) * rad
  const horizontal = Math.cos(alt * rad)
  return { west: horizontal * Math.sin(bearing), up: Math.sin(alt * rad), south: horizontal * Math.cos(bearing) }
}

type Target = Body.Sun | Body.Moon

// 與 Astronomy Engine SearchRiseSet 使用相同的地平線折射量及赤道半徑。
// Equator 已包含觀測點視差。升落依真實角半徑判斷，不受畫面放大倍率影響。
const radiusKm = { [Body.Sun]: 695700, [Body.Moon]: 1738.1 }
const horizonLift = 34 / 60

export function apparentAltitude(alt: number, density: number) {
  return alt + density * Math.max(0, Refraction('normal', alt))
}

function measure(body: Target, date: Date, site: Observer) {
  const eq = Equator(body, date, site, true, true)
  const { azimuth: az, altitude: alt } = Horizon(date, site, eq.ra, eq.dec)
  const density = Atmosphere(site.height).density
  const angularRadius = Math.asin(radiusKm[body] / (eq.dist * KM_PER_AU)) / rad
  const level = alt + horizonLift * density
  const above = level >= -angularRadius
  const apparent = apparentAltitude(alt, density)
  const dir = direction(az, apparent)
  return {
    body, az, alt, apparent, dir, dist: eq.dist, angularRadius, above, level, density,
    partial: above && level < angularRadius,
    visible: above && dir.south >= limit,
  }
}

/** 進站時刻的光線條件：首頁天空依此決定哪些貼圖可以延後載入（render.ts）。 */
export interface Lighting {
  /** 太陽的高度角，度。 */
  readonly sunAlt: number
  /** 月亮是否在畫面的視野內。 */
  readonly moonVisible: boolean
}

export function lighting(date: Date, site: Observer): Lighting {
  return { sunAlt: measure(Body.Sun, date, site).alt, moonVisible: measure(Body.Moon, date, site).visible }
}

// 天空原型：月面亮側的方向。把太陽的方向投影到月球所在位置的天球切平面，以該處的
// 天頂方向為上、觀測者的右手（朝南時的西方）為右，回傳由右起算、逆時針的角度。
// 全程在三維計算，不經畫面投影，太陽在地平線下繞過天底時角度也連續。月球位置接近
// 天頂或天底時「上」沒有定義；呼叫端應避開這兩處，這裡只做退而求其次的處理。
export function terminator(sun: { az: number, alt: number }, moon: { az: number, alt: number }) {
  const s = direction(sun.az, sun.alt), m = direction(moon.az, moon.alt)
  const dot = (a: Direction, b: Direction) => a.west * b.west + a.up * b.up + a.south * b.south
  const reject = (a: Direction, n: Direction) => {
    const k = dot(a, n)
    return { west: a.west - k * n.west, up: a.up - k * n.up, south: a.south - k * n.south }
  }
  let up = reject({ west: 0, up: 1, south: 0 }, m)
  const length = Math.hypot(up.west, up.up, up.south)
  if (length < .05) {
    const away = direction(moon.az + 180, 0)
    up = reject(away, m)
  }
  const norm = Math.hypot(up.west, up.up, up.south)
  up = { west: up.west / norm, up: up.up / norm, south: up.south / norm }
  // right = up × m；以 (west, up, south) 為右手座標，朝南時得到西方。
  const right = {
    west: up.up * m.south - up.south * m.up,
    up: up.south * m.west - up.west * m.south,
    south: up.west * m.up - up.up * m.west,
  }
  const t = reject(s, m)
  return Math.atan2(dot(t, up), dot(t, right))
}

// 天空原型：一頁讀完是一個夜晚。入夜取太陽中心低於地平線 12°，黎明取升到 -3.5°，
// 約日出前一刻鐘，東方地平線已有第一道曙光。白天到達的訪客先經過日落；入夜後到達的直接從當下開始。
export function nightSpan(date: Date, site: Observer) {
  const start = +date
  const dusk = SearchAltitude(Body.Sun, site, -1, date, 1.2, -12)
  const nextDawn = SearchAltitude(Body.Sun, site, 1, date, 1.2, -3.5)
  if (!dusk || !nextDawn) return undefined
  const dark = +nextDawn.date < +dusk.date
  const nightfall = dark ? start : +dusk.date
  const dawnEvent = dark ? nextDawn : SearchAltitude(Body.Sun, site, 1, dusk.date, 1.2, -3.5)
  if (!dawnEvent) return undefined
  const dawn = +dawnEvent.date
  // 首頁那一屏的前 45% 走到太陽剩 3° 高，其餘留給日落與暮光。
  const low = dark ? undefined : SearchAltitude(Body.Sun, site, -1, date, 1.2, 3)
  const sunset = low && +low.date > start && +low.date < nightfall ? +low.date : undefined
  function evening(progress: number) {
    const p = Math.min(1, Math.max(0, progress))
    if (sunset === undefined) return start + (nightfall - start) * p
    return p < .45 ? start + (sunset - start) * p / .45 : sunset + (nightfall - sunset) * (p - .45) / .55
  }
  return { start, nightfall, dawn, evening, night: (progress: number) => nightfall + (dawn - nightfall) * progress }
}

// 時間尺只隨日期與觀測點改變。先找上緣接觸地平線的時刻，再往可見的一側
// 找下緣接觸的時刻。前後多查半小時，涵蓋跨午夜的升落。
export function timeScale(start: number, end: number, site: Observer) {
  const intervals: { body: Target, from: number, to: number }[] = []
  const margin = 30 * minute
  for (const body of [Body.Sun, Body.Moon] as const) {
    for (const dir of [1, -1] as const) {
      let cursor = start - margin
      while (cursor < end + margin) {
        const days = (end + margin - cursor) / (1440 * minute)
        const edge = SearchRiseSet(body, site, dir, new Date(cursor), days)
        if (!edge) break
        cursor = +edge.date + minute
        const o = measure(body, edge.date, site)
        if (o.dir.south < limit) continue
        const alt = o.angularRadius - horizonLift * o.density
        const full = SearchAltitude(body, site, dir, edge, dir / 48, alt)
        const other = full ? +full.date : +edge.date + dir * margin
        const from = Math.max(start, Math.floor(Math.min(+edge.date, other) / minute) * minute)
        const to = Math.min(end - 1000, Math.ceil(Math.max(+edge.date, other) / minute) * minute)
        if (from < to) intervals.push({ body, from, to })
      }
    }
  }

  // 平時每格一分鐘，升落區每格一秒。重疊的部分只展開一次，高緯度
  // 升落特別久時限制占用的格數，保留其餘時間的操作空間。
  const stops = [{ ms: start, value: 0 }]
  function append(ms: number, fine = false) {
    const last = stops[stops.length - 1]
    if (ms <= last.ms) return
    const duration = ms - last.ms
    const steps = fine ? Math.min(duration / 1000, 240) : Math.ceil(duration / minute)
    stops.push({ ms, value: last.value + steps })
  }
  for (const { from, to } of intervals.sort((a, b) => a.from - b.from)) {
    append(from)
    append(to, true)
  }
  // 最後一格停在當天 23:59:59，避免午夜附近兩格落在同一秒。
  append(end - minute)
  append(end - 1000)
  const max = stops[stops.length - 1].value
  function map(x: number, key: 'ms' | 'value', out: 'ms' | 'value') {
    const i = stops.findIndex(point => point[key] >= x)
    if (i < 0) return stops[stops.length - 1][out]
    if (i === 0) return stops[0][out]
    const a = stops[i - 1], b = stops[i]
    return a[out] + (b[out] - a[out]) * (x - a[key]) / (b[key] - a[key])
  }
  return {
    max, intervals,
    position: (ms: number) => map(ms, 'ms', 'value'),
    instant: (value: number) => Math.round(map(value, 'value', 'ms') / 1000) * 1000,
  }
}

/**
 * 天空方塊的投影。`textEdge` 是舞台上方文字的下緣在天空方塊裡的 y（預設是版面沒有縮小時的值），
 * 天頂固定在它下方，舞台因畫面不夠高而上移時，天空跟著壓低，日月不會移到名字與職稱後面。
 */
export function viewport(width: number, textEdge = width <= 475 ? 40 : 52) {
  const fall = Math.min(147, Math.max(35, width * .093))
  const radius = ((width / 2) ** 2 + fall ** 2) / (2 * fall)
  const mobile = Math.max(0, Math.min(1, (680 - width) / 360))
  const base = (width <= 475 ? 312 : 335) - 109 * mobile
  const ceiling = textEdge + (width <= 475 ? 32 : 26)
  const horizon = (x: number) => base + radius - Math.sqrt(Math.max(0, radius ** 2 - (x - width / 2) ** 2))

  // 以正南地平線為中心做等距方位投影。天頂的方位角不定，
  // 直接用方向向量，避免方位角過北或高度接近 90° 時跳變。
  function project({ west, up, south }: Direction) {
    const norm = Math.hypot(west, up)
    const scale = norm < 1e-10 ? 1 : Math.atan2(norm, south) / norm
    const u = west * scale / halfAngle
    const q = up * scale / halfAngle
    // 窄螢幕拉寬低空視野，和方位刻度一起避開前景。兩端仍固定在 ±130°。
    const x = width / 2 * (1 + u + mobile * .69 * u * ((1 - u * u) * (1 - q)) ** 3)
    // 將半圓天空壓進橫幅，保留弧形地平線。整段只用一條單調函數。
    const f = 3.55 * q / (1 + 2.55 * q)
    const y = base - (base - ceiling) * f + (horizon(x) - base) * (1 - .35 * f)
    return { x, y }
  }

  const bearing = (az: number) => project(direction(az, 0))
  const clearance = ({ x, y }: { x: number, y: number }) => Math.hypot(x - width / 2, y - base - radius) - radius
  const k = Math.min(1, Math.max(0, (width - 310) / 590))
  const scale = .64 + .36 * k * k * (3 - 2 * k)

  // 日月的示意圓盤比真實角直徑大。只在低空放大中心到地平線的距離，
  // 讓上緣接觸、半顆露出、下緣離開分別對應 -R、0、+R。軌跡共用此投影。
  function disk(o: ReturnType<typeof measure>) {
    if (!o.visible) return { ...bearing(o.az), radius: 0 }
    const point = project(o.dir)
    const r = (o.body === Body.Sun ? 19.5 : 26.5) * scale
    const distance = clearance(point)
    if (distance >= 3 * r) return { ...point, radius: r }
    let height = r * o.level / o.angularRadius
    if (!o.partial) {
      // 下緣離開之後逐漸接回原投影，保留高空的位置與視野。
      const alt = apparentAltitude(o.angularRadius - horizonLift * o.density, o.density)
      const full = clearance(project(direction(o.az, alt)))
      const t = Math.max(0, (distance - full) / (3 * r - full))
      height = distance + (r - full) * (1 - t * t * (3 - 2 * t))
    }
    // 保留方位的 x 座標，依地球弧面反求 y。斜向升落也能相切。
    const y = base + radius - Math.sqrt((radius + height) ** 2 - (point.x - width / 2) ** 2)
    return { x: point.x, y, radius: r }
  }
  return { width, radius, base, ceiling, project, bearing, clearance, disk, scale }
}

export type View = ReturnType<typeof viewport>

export function scene(date: Date, site: Observer, view: View) {
  function place(body: Target) {
    const o = measure(body, date, site)
    const point = o.visible ? view.project(o.dir) : view.bearing(o.az)
    return { ...o, ...point }
  }
  const sun = place(Body.Sun), moon = place(Body.Moon)
  // 月相和地表受光仍由幾何方向計算，折射只影響觀測者眼中的位置。
  const s = direction(sun.az, sun.alt), m = direction(moon.az, moon.alt)
  const cos = s.up * m.up + s.west * m.west + s.south * m.south
  const ratio = moon.dist / sun.dist
  const phase = (1 + (ratio - cos) / Math.sqrt(1 + ratio * ratio - 2 * ratio * cos)) / 2

  // 將月球北極與光源方向也投到同一切平面，過天頂時月面不會翻轉。
  function angle(axis: Direction) {
    if (!moon.visible) return 0
    const west = m.west + axis.west * .0001
    const up = m.up + axis.up * .0001
    const south = m.south + axis.south * .0001
    const az = 180 + Math.atan2(west, south) / rad
    const alt = Math.atan2(up, Math.hypot(west, south)) / rad
    const p = view.project(direction(az, apparentAltitude(alt, Atmosphere(site.height).density)))
    return Math.atan2(moon.y - p.y, p.x - moon.x)
  }
  const north = RotateVector(Rotation_EQJ_HOR(date, site), RotationAxis(Body.Moon, date).north)
  const roll = Math.PI / 2 - angle({ west: north.y, up: north.z, south: -north.x })
  const light = angle(s)
  const lib = Libration(date)
  const eq = EquatorFromVector(RotateVector(Rotation_EQJ_EQD(date), GeoVector(Body.Sun, date, true)))
  const longitude = (eq.ra - SiderealTime(date)) * 15 * rad
  // 月面轉角仍按原始方向計算。日月都遠離地平線後才啟用原本的防重疊縮放。
  const solar = view.disk(sun), lunar = view.disk(moon)
  let fit = 1
  if (sun.visible && moon.visible) {
    const distance = Math.hypot(solar.x - lunar.x, solar.y - lunar.y)
    const separation = Math.min(1, Math.max(.04, distance / (53 * view.scale)))
    const altitude = Math.min(view.clearance(sun) / solar.radius, view.clearance(moon) / lunar.radius)
    fit -= (1 - separation) * Math.min(1, Math.max(0, altitude - 1))
  }
  return {
    sun: { ...sun, ...solar, radius: solar.radius * fit },
    moon: { ...moon, ...lunar, radius: lunar.radius * fit },
    phase, light, roll, lib, longitude, latitude: eq.dec * rad, scale: view.scale * fit,
  }
}

export type Scene = ReturnType<typeof scene>

// 一般每三分鐘取樣，地平線附近細分至十五秒，保留整點刻度。
export function track(body: Target, start: number, end: number, site: Observer) {
  const sample = (ms: number) => measure(body, new Date(ms), site)
  const points = []
  let previous = sample(start)
  let previousTime = start
  const hour = 60 * minute
  for (let t = start; t <= end;) {
    const now = t === start ? previous : sample(t)
    if (now.visible !== previous.visible) {
      let lo = previousTime, hi = t
      while (hi - lo > 1000) {
        const mid = Math.floor((lo + hi) / 2)
        if (sample(mid).visible === previous.visible) lo = mid
        else hi = mid
      }
      const ms = now.visible ? hi : lo
      points.push({ ms, observation: sample(ms), move: now.visible, hour: false })
    }
    if (now.visible) points.push({ ms: t, observation: now, move: t === start, hour: t < end && (t - start) % hour === 0 })
    if (t === end) break
    previous = now
    previousTime = t
    const step = Math.abs(now.level) < 1.25 ? minute / 4 : 3 * minute
    t = Math.min(end, t + step, t + hour - (t - start) % hour)
  }
  return points
}

// 午夜還在天空時，把同一次升落補完整。高緯度若整天都可見，保留當日的範圍。
export function passes(body: Target, start: number, end: number, site: Observer) {
  const hour = 60 * minute
  function extend(t: number, step: number) {
    for (let i = 0; i <= 24; i++) {
      if (!measure(body, new Date(t + i * step), site).visible) return t + i * step
    }
    return t
  }
  const groups: ReturnType<typeof track>[] = []
  for (const point of track(body, extend(start, -hour), extend(end, hour), site)) {
    if (point.move) groups.push([])
    groups[groups.length - 1].push(point)
  }
  return groups.filter(group => group[0].ms < end && group[group.length - 1].ms >= start)
}
