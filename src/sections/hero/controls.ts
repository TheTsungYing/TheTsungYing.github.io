import { Body, Observer, SearchRiseSet } from 'astronomy-engine'
import { lighting, minute, nightSpan, passes, rad, scene, taichung, timeScale, viewport } from './sky'
import type { SkyScriptText } from '../../data/sky'
import { createSurface, globe, outline } from './render'
import type { Stars } from './stars'

const pad = (n: number) => String(n).padStart(2, '0')
const taipei = (value: string) => new Date(value + '+08:00')
const attribute = (node: Element, name: string, value: unknown) => node.setAttribute(name, String(value))
/** 把樣板裡的 `{名稱}` 換成對應的值（樣板來自 src/data/sky.ts 的 skyScriptText.format）。 */
const fill = (template: string, values: Readonly<Record<string, string>>) =>
  template.replace(/\{(\w+)\}/g, (match, name: string) => Object.hasOwn(values, name) ? values[name] : match)

/** 首頁天空目前的狀態，給隱藏的終端機（src/sections/terminal/）讀取時刻與地點；天空還沒啟動時是 undefined。 */
let active: Sky | undefined
export const activeSky = () => active

export function start(root: HTMLElement) {
  const get = <T extends Element = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!
  // 執行時才切換的介面文字由 Horizon.astro 在建置時寫進 data-text（src/data/sky.ts 的 skyScriptText）。
  if (!root.dataset.text) throw new Error('#horizon 缺少 data-text')
  const text = JSON.parse(root.dataset.text) as SkyScriptText
  const button = (id: string) => get<HTMLButtonElement>(id)
  const toggle = document.querySelector<HTMLButtonElement>('#profile-sky')!
  const toggleItem = toggle.closest('li') ?? toggle
  const canvas = get<HTMLCanvasElement>('skySurface')
  const sky = get('sky')
  const range = get<HTMLInputElement>('timeRange')
  const ticks = root.querySelectorAll<HTMLElement>('.slider span')
  const date = get<HTMLInputElement>('when')
  const time = get<HTMLInputElement>('at')
  const preset = root.querySelectorAll<HTMLButtonElement>('[data-scene]')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const params = new URLSearchParams(location.search)
  const at = params.get('at') ?? ''
  let site = taichung
  let live = !/^(19\d\d|20\d\d|2100)-\d\d-\d\dT\d\d:\d\d$/.test(at)
    || !Number.isFinite(+taipei(at)) || local(taipei(at)) !== at
  let instant = live ? new Date() : taipei(at)
  // ?at= 指定的時刻；播放今晚結束後回到這裡，沒有指定時回到現在。
  const fixed = live ? undefined : instant
  let clock = params.get('clock') === '1', paths = params.get('paths') === '1'
  let open = clock || paths, moving = !motion.matches, inView = true
  let surface: Awaited<ReturnType<typeof createSurface>> | undefined
  // 天空無法使用（建立失敗、或繪圖環境遺失到恢復之前）時為真；載入中的停用狀態不算，HTML 原本的停用按鈕在那段時間維持原樣。
  let unusable = false
  // 真實星空在首頁天空建立後的閒置時間才載入（stars.ts 與星表檔案），載入失敗時天空維持沒有星。
  let stars: Stars | undefined
  let starsRequested = false
  let frame = 0, seconds = 0, lastFrame = 0
  let playFrame = 0, previous = 0, playEnd = 0
  // 播放速度（天空時間與實際時間的倍率）。播放一天固定 2400 倍；播放今晚依夜長調整，冬夏都約 19 秒播完，
  // 加上升落附近放慢的時間，整段約 20 到 25 秒。
  let rate = 2400
  // 播放中的序列：面板的「播放一天」或首頁的「播放今晚」，同一時間只有一個。
  let playing: '' | 'day' | 'tonight' = ''
  const tonight = button('tonight')
  const tonightText = tonight.querySelector('span')!
  const tonightLabel = tonightText.textContent
  let gap = Infinity
  let scale: ReturnType<typeof timeScale> | undefined
  let scaleDay = ''
  const stage = sky.parentElement!
  // 舞台上方文字的下緣在天空方塊裡的位置：天空方塊往上超出舞台的距離，減去舞台的上距。
  const textEdge = () => -sky.offsetTop - parseFloat(getComputedStyle(stage).marginTop)
  let edge = textEdge()
  let view = viewport(sky.clientWidth, edge)
  let earth = globe(view, site)
  let drawnDay = ''
  const trails = new Map<string, ReturnType<typeof passes>>()
  const drawn = new Map<string, number>()
  // 天空原型：捲過首頁時把畫面上的時間推向入夜。觀測模式一律顯示所選的時間。
  let dusk = 0
  let span: ReturnType<typeof nightSpan>
  let spanKey = ''
  function night() {
    const key = site.latitude + ',' + site.longitude + ',' + Math.floor(+instant / minute)
    if (key !== spanKey) {
      spanKey = key
      span = nightSpan(instant, site)
    }
    return span
  }
  function shown() {
    if (!dusk || open || playing) return instant
    const s = night()
    return s ? new Date(s.evening(dusk)) : instant
  }

  function local(d: Date) {
    const offset = site === taichung ? 480 : -d.getTimezoneOffset()
    return new Date(+d + offset * minute).toISOString().slice(0, 16)
  }
  function midnight(day: string, minutes = 0) {
    if (site === taichung) return +taipei(day + 'T00:00') + minutes * minute
    return new Date(day + 'T00:00:00').setMinutes(minutes)
  }
  function updateSlider(day: string, reading: string) {
    if (!scale || scaleDay !== day) {
      scaleDay = day
      const ruler = timeScale(midnight(day), midnight(day, 1440), site)
      scale = ruler
      range.max = String(ruler.max)
      const percent = (ms: number) => 100 * ruler.position(ms) / ruler.max
      ticks.forEach((tick, i) => {
        tick.style.left = percent(midnight(day, i * 360)) + '%'
      })
      get('timeMarks').replaceChildren(...ruler.intervals.map(({ body, from, to }) => {
        const mark = document.createElement('i')
        mark.classList.toggle('lunar', body === Body.Moon)
        mark.style.left = percent(from) + '%'
        mark.style.width = percent(to) - percent(from) + '%'
        return mark
      }))
    }
    const position = Math.round(scale.position(+instant))
    if (range.valueAsNumber !== position) range.valueAsNumber = position
    attribute(range, 'aria-valuetext', reading)
  }
  function drawPaths(day: string) {
    if (drawnDay !== day) {
      drawnDay = day
      drawn.clear()
      const start = midnight(day), end = midnight(day, 1440)
      trails.set('sun', passes(Body.Sun, start, end, site))
      trails.set('moon', passes(Body.Moon, start, end, site))
      drawBearings()
    }
    for (const [name, groups] of trails) {
      // 午夜前後可能是兩次不同的月升。地平線下時顯示時間最近的那一次。
      const index = groups.findIndex((group, i) => !groups[i + 1]
        || +instant < (group[group.length - 1].ms + groups[i + 1][0].ms) / 2)
      if (index === drawn.get(name)) continue
      drawn.set(name, index)
      let d = '', ticks = ''
      for (const point of groups[index] ?? []) {
        const { x, y } = view.disk(point.observation)
        const xy = x.toFixed(2) + ' ' + y.toFixed(2)
        d += (point.move ? 'M' : 'L') + xy
        if (point.hour) ticks += 'M' + xy + 'h.01'
      }
      // 天空極窄時投影可能算不出位置（NaN），整條軌跡不畫，不寫入無效的路徑。
      if (d.includes('NaN')) d = ticks = ''
      attribute(get(name + 'Path'), 'd', d)
      attribute(get(name + 'Ticks'), 'd', ticks)
    }
  }
  function drawBearings() {
    let marks = ''
    for (let az = 50; az <= 310; az += 5) {
      const { x, y } = view.bearing(az)
      marks += 'M' + x + ' ' + (y + 4) + 'v' + (az % 45 ? 3 : 8)
      if (az === 90 || az === 270) {
        const label = get(az === 90 ? 'east' : 'west')
        attribute(label, 'x', x)
        attribute(label, 'y', y + 30)
      }
    }
    attribute(get('bearings'), 'd', marks)
  }

  function paint(updateControls = true) {
    if (!surface || !view.width) return
    const moment = shown()
    const data = scene(moment, site, view)
    // 最近的圓盤邊緣與地平線相隔幾度，負值代表正在穿越。
    gap = Math.min(...[data.sun, data.moon].map(o => Math.abs(o.level) - o.angularRadius))
    surface.update(view, earth, data, moment, site)
    stars?.place(moment, site, view, data)
    surface.draw(view, seconds)
    const stamp = local(instant), day = stamp.slice(0, 10), hhmm = stamp.slice(11)
    if (playing === 'tonight') tonightText.textContent = hhmm
    if (!open || !updateControls) return
    const city = site === taichung ? text.clock.home : text.clock.away
    const offset = site === taichung ? 480 : -instant.getTimezoneOffset()
    get('zone').textContent = fill(text.format.zone, {
      place: site === taichung ? city : text.clock.deviceZone,
      offset: (offset < 0 ? '−' : '+') + pad(Math.floor(Math.abs(offset) / 60)) + ':' + pad(Math.abs(offset) % 60),
    })
    get('location').textContent = city
    get('shortTime').textContent = hhmm
    attribute(button('clockTrigger'), 'aria-label', fill(text.format.clock, { place: city, date: day, time: hhmm }) + text.clock.adjust)
    attribute(button('live'), 'aria-pressed', live)
    const reading = hhmm + ':' + pad(instant.getSeconds())
    if (clock) updateSlider(day, reading)
    if (document.activeElement !== date) date.value = day
    if (document.activeElement !== time && time.value !== reading) time.value = reading
    preset.forEach(b => attribute(b, 'aria-pressed', !live && !instant.getSeconds() && b.dataset.scene === stamp))
    if (!paths) return
    drawPaths(day)
    for (const name of ['sun', 'moon'] as const) {
      const body = data[name], gap = get(name + 'Gap')
      attribute(gap, 'cx', body.x)
      attribute(gap, 'cy', body.y)
      attribute(gap, 'r', body.visible ? body.radius + 2 : 0)
      const { status, position, format } = text
      get(name + 'Status').textContent = !body.above ? status.below : !body.visible ? status.outside
        : body.partial ? status.partial : body.apparent >= 80 ? status.zenith : status.above
      const precision = body.partial ? 2 : 1
      const degrees = (body.above ? body.apparent : body.alt).toFixed(precision)
      const altitude = (body.above ? position.apparent : position.geometric) + (Number(degrees) === 0 ? '0' : degrees)
      get(name + 'Position').textContent = position.azimuth + body.az.toFixed(1) + '°' + format.separator + altitude + '°'
        + (name === 'moon' ? format.separator + position.lit + (100 * data.phase).toFixed(1) + '%' : '')
    }
  }

  function magnify(on: boolean) {
    get('islandDetail').hidden = !on
    attribute(button('mapPin'), 'aria-expanded', on)
  }
  attribute(get('islandShape'), 'd', outline((lon, lat) => [86 + (lon - 120.68) * 35 * Math.cos(23.5 * rad), 64 - (lat - 24.15) * 35]))
  button('mapPin').onclick = () => magnify(get('islandDetail').hasAttribute('hidden'))
  button('hideMap').onclick = () => { magnify(false); button('mapPin').focus({ preventScroll: true }) }

  /*
   * 播放今晚的範圍：從回到的時刻（?at= 指定的時刻或現在）所在的當地日期，日落前的最後一個整分播到隔天
   * 日出後的第一個整分，與面板的日出、日落捷徑取同樣的整分。還沒到當天的日出時，播的是前一天日落到
   * 當天日出，也就是正在經歷的這一晚。極區等找不到升落時沒有範圍，按鈕隱藏。
   */
  function tonightRange() {
    const from = fixed ?? new Date()
    const start = new Date(midnight(local(from).slice(0, 10)))
    const rise = SearchRiseSet(Body.Sun, site, 1, start, 1)
    const set = rise && +rise.date > +from
      ? SearchRiseSet(Body.Sun, site, -1, rise.date, -1.5)
      : SearchRiseSet(Body.Sun, site, -1, start, 1)
    const end = set && SearchRiseSet(Body.Sun, site, 1, set.date, 1.5)
    if (!set || !end) return undefined
    return [Math.floor(+set.date / minute) * minute, Math.ceil(+end.date / minute) * minute] as const
  }
  function playback(next: typeof playing) {
    if (next === playing) return
    cancelAnimationFrame(playFrame)
    playFrame = 0
    playing = ''
    const range = next === 'day'
      ? [midnight(local(instant).slice(0, 10)), midnight(local(instant).slice(0, 10), 1440) - minute] as const
      : next === 'tonight' ? tonightRange() : undefined
    if (next && range) {
      playing = next
      live = false
      instant = new Date(range[0])
      playEnd = range[1]
      rate = next === 'tonight' ? (range[1] - range[0]) / 19000 : 2400
      paint()
      previous = performance.now()
      playFrame = requestAnimationFrame(advance)
    }
    const day = playing === 'day', night = playing === 'tonight'
    const pause = 'M6 5h4v14H6ZM14 5h4v14h-4Z', play = 'M7 4 20 12 7 20Z'
    attribute(button('play'), 'aria-pressed', day)
    attribute(button('play'), 'aria-label', day ? text.play.pause : text.play.play)
    attribute(get('playerIcon'), 'd', day ? pause : play)
    attribute(tonight, 'aria-label', night ? tonight.dataset.pause : tonight.dataset.play)
    attribute(get('tonightIcon'), 'd', night ? pause : play)
    tonight.toggleAttribute('data-playing', night)
    if (!night) tonightText.textContent = tonightLabel
  }
  /** 播放今晚播完或按下暫停：回到 ?at= 指定的時刻，沒有指定時回到現在（等同面板的「現在」）。 */
  function home() {
    if (fixed) seek(fixed)
    else seek(new Date(), true)
  }
  function stopTonight() {
    if (playing === 'tonight') home()
  }
  function advance(t: number) {
    if (t - previous < (gap > 1 ? 32 : 14)) {
      playFrame = requestAnimationFrame(advance)
      return
    }
    const elapsed = Math.min(75, t - previous)
    previous = t
    // 只在播放時放慢升落。以每分鐘 0.28° 保守估計接觸前可跳過的時間。
    const clear = Math.max(0, gap) * minute / .28
    const step = Math.min(elapsed * rate, clear + Math.min(3200, elapsed * 100))
    instant = new Date(Math.min(playEnd, +instant + step))
    paint()
    if (+instant < playEnd) playFrame = requestAnimationFrame(advance)
    else if (playing === 'tonight') home()
    else playback('')
  }
  function display() {
    if (!open) {
      clock = paths = false
      magnify(false)
    }
    if (!clock && playing === 'day') playback('')
    if (unusable) {
      // 天空無法建立（沒有 WebGL 2）：頁首的圖示只留作品牌裝飾，也不顯示提示文字。
      // 輔助技術略過整個清單項目，導覽清單不會多出一個空白項目。
      toggle.removeAttribute('title')
      toggle.removeAttribute('aria-label')
      attribute(toggleItem, 'aria-hidden', true)
      toggle.dataset.unusable = ''
    } else {
      toggle.title = open ? text.toggle.hide : text.toggle.show
      attribute(toggle, 'aria-label', toggle.title)
      toggleItem.removeAttribute('aria-hidden')
      delete toggle.dataset.unusable
    }
    attribute(toggle, 'aria-expanded', open)
    get('instruments').hidden = !open
    get('mapOverlay').hidden = !open || site !== taichung
    get('cosmos').toggleAttribute('hidden', !open)
    for (const id of ['paths', 'marks']) get(id).toggleAttribute('hidden', !paths)
    root.querySelector<HTMLElement>('.inset')!.hidden = !clock && !paths
    get('clockPanel').hidden = !clock
    get('readout').hidden = !paths
    get('events').hidden = site !== taichung
    attribute(button('clockTrigger'), 'aria-expanded', clock)
    attribute(button('arcTrigger'), 'aria-expanded', paths)
    button('arcTrigger').querySelector('span')!.textContent = paths ? text.paths.close : text.paths.open
    if (live) instant = new Date()
    paint()
  }
  function resize() {
    edge = textEdge()
    view = viewport(sky.clientWidth, edge)
    earth = globe(view, site)
    drawnDay = ''
    // 上緣已可見時圓心可能還在地平線下，軌跡與地球共用同一條邊界。
    const { width, radius } = view
    const rim = view.bearing(310).y
    attribute(get('skyEdge'), 'd', `M0 0H${width}V${rim}A${radius} ${radius} 0 0 0 0 ${rim}Z`)
    attribute(get('shoreline'), 'd', earth.path ?? '')
    if (earth.path) {
      button('mapPin').style.left = earth.x + 'px'
      button('mapPin').style.top = earth.y + 'px'
    }
    // 播放今晚放在左下角，按鈕右緣下方的地平線再往上留 12px。按鈕高 30px，寬約 104px。
    const left = Math.round(Math.max(12, width * .04))
    const edgeX = left + 104 - width / 2
    tonight.style.left = left + 'px'
    tonight.style.top = Math.round(view.base + radius - Math.sqrt(radius ** 2 - edgeX ** 2) - 42) + 'px'
    paint()
  }
  toggle.onclick = () => { open = !open; display() }
  button('clockTrigger').onclick = () => { clock = !clock; display() }
  button('arcTrigger').onclick = () => { paths = !paths; display() }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !open) return
    if (!get('islandDetail').hidden) return button('hideMap').click()
    open = false
    display()
    toggle.focus({ preventScroll: true })
  })

  function seek(d: Date, now = false) {
    playback('')
    live = now
    instant = d
    paint()
  }
  button('live').onclick = () => seek(new Date(), true)
  // 按下滑桿就交回控制權，手動操作直接顯示所選時間，不排入播放序列。
  range.onpointerdown = () => playback('')
  range.oninput = () => {
    if (scale) seek(new Date(scale.instant(range.valueAsNumber)))
  }
  time.onchange = date.onchange = () => {
    const stamp = date.value + 'T' + time.value
    const selected = site === taichung ? taipei(stamp) : new Date(stamp)
    if (date.validity.valid && time.validity.valid && Number.isFinite(+selected) && local(selected) === stamp.slice(0, 16)) {
      seek(selected)
    } else {
      date.value = local(instant).slice(0, 10)
      time.value = local(instant).slice(11) + ':' + pad(instant.getSeconds())
    }
  }
  preset.forEach(b => { b.onclick = () => seek(taipei(b.dataset.scene!)) })
  function seekSun(direction: 1 | -1) {
    const start = midnight(local(instant).slice(0, 10))
    const event = SearchRiseSet(Body.Sun, site, direction, new Date(start), 1)
    if (!event) return
    // 日出、日落捷徑取上緣仍可見的那個整分。
    const round = direction === 1 ? Math.ceil : Math.floor
    seek(new Date(round(+event.date / minute) * minute))
  }
  button('sunrise').onclick = () => seekSun(1)
  button('sunset').onclick = () => seekSun(-1)
  button('play').onclick = () => playback(playing === 'day' ? '' : 'day')
  tonight.onclick = () => playing === 'tonight' ? home() : playback('tonight')

  const locate = button('locate')
  function relocate(observer: Observer, message: string) {
    site = observer
    scale = undefined
    locate.disabled = false
    locate.querySelector('span')!.textContent = site === taichung ? text.locate.home : text.locate.back
    get('message').textContent = message
    magnify(false)
    resize()
    display()
    offerTonight()
  }
  locate.onclick = () => {
    playback('')
    if (site !== taichung) return relocate(taichung, '')
    if (!navigator.geolocation) return relocate(taichung, text.locate.unsupported)
    locate.disabled = true
    locate.querySelector('span')!.textContent = text.locate.busy
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => relocate(new Observer(coords.latitude, coords.longitude, 0), text.locate.located),
      () => relocate(taichung, text.locate.failed),
      { timeout: 10000, maximumAge: 60000 },
    )
  }

  /*
   * 自動降級：以實際重畫的間隔判斷裝置是否跑得動。背景動畫每 40 ms 重畫一次，取整到螢幕的幀間隔後，
   * 30 Hz 到 144 Hz 的螢幕都在 40～67 ms 之間；每 30 次重畫取一次中位數，連續兩次超過 70 ms（每秒
   * 不到約 14 次）才降一級。第一級把畫布解析度降到 0.6 倍，第二級停止連續動畫，只在時刻與尺寸改變時
   * 重畫。迴圈開始後 5 秒內不判斷；切換分頁、迴圈重新開始或單次停頓超過 1 秒時重新起算，不把載入與
   * 切換的卡頓算進去。只往下降，不回升。
   */
  let level = 0, slow = 0, since = 0, tickAt = 0, drawAt = 0
  let spans: number[] = []
  function watch(t: number, drew: boolean) {
    const gap = t - tickAt
    tickAt = t
    // 播放序列每一幀都重畫整個天空，播放期間與播完後的 5 秒不列入判斷。
    if (!since || gap > 1000 || playing) {
      since = t
      spans = []
      drawAt = 0
      return
    }
    if (!drew) return
    if (drawAt && t - since > 5000) spans.push(t - drawAt)
    drawAt = t
    if (spans.length < 30) return
    const median = spans.sort((a, b) => a - b)[15]
    spans = []
    slow = median > 70 ? slow + 1 : 0
    if (slow < 2) return
    slow = since = 0
    level++
    if (level === 1) {
      surface?.lower(.6)
      paint(false)
    } else schedule()
  }
  function animate(t: number) {
    const due = t - lastFrame >= 40
    watch(t, due)
    if (due) {
      seconds += Math.min(.16, (t - (lastFrame || t)) / 1000)
      lastFrame = t
      if (live) {
        // 直接讀取裝置時間，掉幀或切回分頁時不累積誤差。升落沿用背景的
        // 繪製頻率，其餘時段每秒重算一次。讀數只在整秒改變時更新。
        const now = Date.now()
        const newSecond = Math.floor(now / 1000) !== Math.floor(+instant / 1000)
        if (newSecond || gap < .05) {
          instant = new Date(now)
          paint(newSecond)
        } else surface?.draw(view, seconds)
      } else if (!playing) surface?.draw(view, seconds)
    }
    // 降到第二級時 watch 已呼叫 schedule 停止迴圈，這一幀之後不再排下一幀。
    if (level < 2) frame = requestAnimationFrame(animate)
  }
  function schedule() {
    cancelAnimationFrame(frame)
    lastFrame = since = 0
    button('motion').hidden = motion.matches || level > 1
    offerTonight()
    attribute(button('motion'), 'aria-pressed', moving)
    button('motion').querySelector('span')!.textContent = moving ? text.motion.pause : text.motion.play
    attribute(get('motionIcon'), 'd', moving ? 'M6 5h4v14H6ZM14 5h4v14h-4Z' : 'M7 4 20 12 7 20Z')
    if (surface && moving && level < 2 && !motion.matches && !document.hidden && inView) frame = requestAnimationFrame(animate)
  }
  /** 播放今晚與暫停背景一樣：偏好減少動態效果、降到第二級或天空沒有建立時不顯示。 */
  function offerTonight() {
    if (motion.matches || level > 1 || !surface) stopTonight()
    tonight.hidden = motion.matches || level > 1 || !surface || !tonightRange()
  }
  function tick() {
    if (live && !document.hidden && inView) {
      instant = new Date()
      paint()
    }
  }
  button('motion').onclick = () => { moving = !moving; schedule() }
  motion.addEventListener('change', () => {
    moving = !motion.matches
    schedule()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopTonight()
      playback('')
    }
    tick()
    schedule()
  })
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    // 首頁捲出畫面時播放今晚停止並回到現在，回來時不會停在半夜。
    if (!inView) stopTonight()
    tick()
    schedule()
  }).observe(root)
  new ResizeObserver(resize).observe(sky)
  // 天空方塊的高度固定，只有視窗高度改變時不會觸發上面的觀察，另外檢查舞台是否上移。
  window.addEventListener('resize', () => { if (textEdge() !== edge) resize() })
  // 暫停背景或偏好減少動態效果時沒有動畫迴圈，仍保留時鐘更新。
  window.setInterval(() => { if (!moving || level > 1) tick() }, 1000)

  function fallback() {
    surface = undefined
    unusable = true
    toggle.disabled = canvas.hidden = true
    open = false
    display()
    schedule()
  }
  function loadStars() {
    if (starsRequested) return
    starsRequested = true
    const begin = () => import('./stars')
      .then(({ loadStars }) => loadStars(root, () => surface?.draw(view, seconds)))
      .then(loaded => {
        stars = loaded
        surface?.attach(loaded)
        paint(false)
      })
      .catch(() => {})
    if ('requestIdleCallback' in window) requestIdleCallback(begin, { timeout: 2500 })
    else setTimeout(begin, 600)
  }
  async function init() {
    try {
      surface = await createSurface(canvas, lighting(shown(), site))
      if (stars) surface.attach(stars)
      unusable = false
      toggle.disabled = canvas.hidden = false
      resize()
      display()
      schedule()
      loadStars()
      // 進站時刻用不到的貼圖之後才下載；每換上一張重畫一次。上傳那一幀較慢，自動降級的判斷從頭起算。
      // 動畫停止、首頁不在畫面上或分頁在背景時，直接換上，不淡入。
      surface.complete(() => {
        since = 0
        paint(false)
      }, () => !moving || motion.matches || level > 1 || !inView || document.hidden)
    } catch {
      fallback()
    }
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fallback() })
  canvas.addEventListener('webglcontextrestored', init)
  void init()

  const api = {
    ready: () => Boolean(surface),
    observing: () => open,
    still: () => !moving || motion.matches || level > 1,
    /** 自動降級後的解析度倍率，延續層沿用。 */
    quality: () => level ? .6 : 1,
    instant: () => instant,
    /** 是否跟著現在的時間走；天空不在畫面上時 `instant` 不更新，讀取現在時刻要自己取時鐘。 */
    live: () => live,
    site: () => site,
    /** 放一顆流星；背景動畫停著（`still()`）或天色太亮時看不到，由呼叫端先檢查。 */
    meteor: () => surface?.meteor(),
    night,
    dusk(progress: number) {
      if (progress === dusk) return
      dusk = progress
      if (!open) paint(false)
    },
  }
  active = api
  return api
}

export type Sky = ReturnType<typeof start>
