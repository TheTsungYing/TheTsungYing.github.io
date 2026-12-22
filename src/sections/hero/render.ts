import type { Observer } from 'astronomy-engine'
import { createGalaxy } from './galaxy'
import { rad, taichung } from './sky'
import type { Lighting, Scene, View } from './sky'
import type { Starfield, Stars } from './stars'
import fragment from './sky.frag?raw'
import albedo from './assets/moon.webp?url'
import terrain from './assets/bump.webp?url'
import worldmap from './assets/day.webp?url'
import nightmap from './assets/night.webp?url'
import clouds from './assets/clouds.webp?url'
import stars from './assets/milky.webp?url'
import sunmap from './assets/sun.webp?url'
import coast from './assets/taiwan.json'

const vertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`

export function outline(project: (lon: number, lat: number) => number[]) {
  return coast.map(ring => ring.map(([lon, lat], i) => {
    const [x, y] = project(lon, lat)
    return (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2)
  }).join('') + 'Z').join('')
}

// 以觀測點為前景基準。台中標記和海岸線沿用著色器的正射投影。
export function globe(view: View, site: Observer) {
  const { width, radius, base } = view
  const lat = site.latitude * rad, lon = site.longitude * rad
  if (site !== taichung) return { lon, lat }
  const x = Math.max(32, Math.min(width * .273, width / 2 - 124))
  const depth = Math.min(69, Math.max(51, width * .049))
  const u = (x - width / 2) / radius
  const limb = Math.sqrt(1 - u * u)
  const diff = Math.asin(-u / Math.cos(lat))
  const theta = lon - diff
  const phi = Math.atan2(Math.sin(lat), Math.cos(lat) * Math.cos(diff)) - Math.acos(1 - depth / (radius * limb))
  // 天空窄到觀測點落在地球圓盤之外時（約 30px 以下，例如截圖工具暫時把視窗縮到 1px），反算不出角度。
  // 這時不畫海岸線、不回傳路徑，地球沿用觀測點本身的經緯度，不把 NaN 寫進 SVG 或著色器。
  if (!Number.isFinite(theta) || !Number.isFinite(phi)) return { lon, lat }
  const path = outline((a, b) => {
    const h = a * rad - theta
    const v = Math.sin(b * rad) * Math.sin(phi) + Math.cos(b * rad) * Math.cos(phi) * Math.cos(h)
    return [width / 2 - radius * Math.cos(b * rad) * Math.sin(h), base + radius * (1 - v)]
  })
  return { lon: theta, lat: phi, path, x, y: base + radius * (1 - limb) + depth }
}

type Maps = Record<string, string>

// 只送出編譯與連結，不在這裡查詢結果：查詢會讓主執行緒同步等待。結果由 linked() 檢查。
function compile(gl: WebGL2RenderingContext, source: string) {
  const program = gl.createProgram()!
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  return program
}

/** 連結失敗時丟出錯誤，訊息包含連結與各著色器的編譯紀錄。 */
function linked(gl: WebGL2RenderingContext, program: WebGLProgram) {
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return
  const logs = (gl.getAttachedShaders(program) ?? []).map(shader => gl.getShaderInfoLog(shader) ?? '')
  throw new Error([gl.getProgramInfoLog(program) ?? '', ...logs].filter(Boolean).join('\n'))
}

// 首頁著色器 main 之前的函式庫：延續層與每幀的合成都沿用，只替換 main。
const library = fragment.slice(0, fragment.indexOf('void main()'))
const composite = library + `uniform sampler2D still;
void main(){
  vec2 p=vec2(uv.x*size.x,(1.-uv.y)*size.y-ground.z);
  vec4 base=texelFetch(still,ivec2(gl_FragCoord.xy),0);
  color=vec4(base.rgb+base.a*moving(p,size.x),1.);
}`

type MilkyLevel = 'medium' | 'bright'
const milkyGain: Record<MilkyLevel, number> = { medium: 5.5, bright: 8 }

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/**
 * 延後載入的貼圖到齊前的替身：1×1 的單色貼圖，取樣結果等於「沒有這一層」。
 * 夜燈、雲與銀河為黑色（沒有燈光、沒有雲、沒有銀河），月面與日面為灰階的平均色，月面地形為平面。
 */
const standIns: Record<string, readonly [number, number, number]> = {
  albedo: [118, 118, 118],
  // 地表取海洋的平均色；sky.frag 由同一個顏色淡入正式的圖（arrive.x），兩處要一致。
  worldmap: [30, 59, 118],
  terrain: [128, 128, 128],
  nightmap: [0, 0, 0],
  clouds: [0, 0, 0],
  stars: [0, 0, 0],
  sunmap: [210, 190, 160],
}

/** 下載並解碼一張貼圖；寬度超過 maxWidth 時縮小。 */
async function fetchImage(url: string, maxWidth: number, priority: 'high' | 'low' | 'auto'): Promise<TexImageSource> {
  const img = new Image()
  img.fetchPriority = priority
  img.src = url
  await img.decode()
  return img.naturalWidth > maxWidth
    ? await createImageBitmap(img, { resizeWidth: maxWidth, resizeHeight: Math.round(img.naturalHeight * maxWidth / img.naturalWidth), resizeQuality: 'high' })
    : img
}

// 編譯全螢幕三角形與指定的片段著色器，載入貼圖並產生 mipmap。
// limits 依貼圖名稱限制上傳寬度：延續層只看得到地球邊緣，地表、夜燈與雲 1024 寬已足夠，上傳時間約為原尺寸的四分之一。
// gentle 用於捲動途中才建立的延續層：貼圖每一幀只上傳一張，避免捲動卡頓。
// later 是進站時刻用不到的貼圖，依下載的先後排列：先以替身上傳，天空先畫出來；回傳的 more() 在之後才依序下載，到齊一張換一張。
async function build(canvas: HTMLCanvasElement, source: string, maps: Maps, limits: Record<string, number> = {}, gentle = false, later: ReadonlySet<string> = new Set()) {
  const names = Object.keys(maps)
  // 先確認有 WebGL 2，沒有的話不下載任何貼圖。有的話建立下載請求，讓出一次主執行緒讓請求送出，
  // 再編譯著色器，下載與編譯同時進行；著色器能在背景編譯時，等待期間不佔用主執行緒。
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!context) throw new Error('WebGL 2')
  const gl = context
  // 繪圖環境遺失後，這一次建立的物件全部失效；之後恢復時由新的 build() 重新建立，舊的不再碰 gl。
  let alive = true
  canvas.addEventListener('webglcontextlost', () => { alive = false }, { once: true })
  // 延續層在閒置時預先建立，維持瀏覽器預設的下載優先順序，不和首頁天空搶頻寬。
  const images = names.filter(name => !later.has(name))
    .map(async name => ({ name, image: await fetchImage(maps[name]!, limits[name] ?? Infinity, gentle ? 'auto' : 'high') }))
  // 下載失敗時由下方的 await 丟出；提早失敗（例如編譯失敗）時沒有人等待，先標記為已處理，避免未處理的 rejection。
  for (const image of images) image.catch(() => {})
  await new Promise(resolve => setTimeout(resolve, 0))
  const program = compile(gl, source)
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  if (parallel) while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await nextFrame()
  linked(gl, program)
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  // 每張貼圖固定使用自己的貼圖單元；之後替換內容時沿用同一個貼圖物件，不必再設定 sampler。
  const textures = names.map((name, i) => {
    gl.uniform1i(uniform(name), i)
    return gl.createTexture()!
  })
  function upload(name: string, image: TexImageSource | readonly [number, number, number]) {
    const i = names.indexOf(name)
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, textures[i]!)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if ('length' in image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...image, 255]))
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  for (const name of later) if (name in maps) upload(name, standIns[name] ?? [0, 0, 0])
  const done = new Set<string>()
  if (gentle) {
    for (const image of images) {
      const { name, image: source } = await image
      upload(name, source)
      await nextFrame()
    }
  } else await Promise.all(images.map(async (image) => {
    const { name, image: source } = await image
    upload(name, source)
  }))
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture')
  /**
   * 下載延後的貼圖，一次一張、每一幀最多上傳一張，每換上一張就呼叫 arrived。
   * 下載或上傳失敗時保留替身，天空照常運作。
   */
  async function more(arrived: (name: string) => void) {
    for (const name of later) {
      if (!(name in maps) || done.has(name)) continue
      done.add(name)
      try {
        const image = await fetchImage(maps[name]!, limits[name] ?? Infinity, 'low')
        await nextFrame()
        if (!alive || gl.isContextLost()) return
        // 先清掉其他繪製留下的錯誤，下面只檢查這次上傳；上傳或產生 mipmap 失敗時（例如記憶體不足）換回替身，不當作已換上。
        gl.getError()
        upload(name, image)
        if (gl.getError() !== gl.NO_ERROR) {
          upload(name, standIns[name] ?? [0, 0, 0])
          continue
        }
        arrived(name)
      } catch {
        // 保留替身。
      }
    }
  }
  return { gl, program, uniform, more, alive: () => alive }
}

/**
 * 依進站時刻決定哪些貼圖可以延後載入，讓天空先畫出來。只延後當下看不到或差別很小的：
 * 日面與月面地形一律延後（圓盤很小）；月亮不在視野內時延後月面；太陽低於地平線 12° 以下時雲很暗、
 * 地表只剩輪廓，延後雲與地表；太陽高於 10° 時銀河被天光蓋過，延後銀河；太陽高於 45° 時看得到的地球都在白天，延後夜燈。
 * 地表、雲與銀河到齊後淡入（createSurface 的 fadeIn）。
 * 回傳的順序就是之後下載的順序：月亮在視野內時月面地形排第一，其餘依畫面上的份量（地表、雲、夜燈、銀河佔的面積大）。
 */
function deferred(light: Lighting): Set<string> {
  const later = new Set<string>()
  if (light.moonVisible) later.add('terrain')
  if (light.sunAlt < -12) later.add('worldmap').add('clouds')
  if (light.sunAlt > 45) later.add('nightmap')
  if (light.sunAlt > 10) later.add('stars')
  if (!light.moonVisible) later.add('albedo')
  return later.add('sunmap').add('terrain')
}

export async function createSurface(canvas: HTMLCanvasElement, light: Lighting) {
  const { gl, program, uniform, more, alive } = await build(canvas, fragment, { albedo, terrain, worldmap, nightmap, clouds, stars, sunmap }, {}, false, deferred(light))
  const ground = uniform('ground')
  const bleed = 230
  // 真實星空（stars.ts）延後載入；載入前 starGain 為 0，著色器不讀取 starfield。
  const starGain = uniform('starGain')
  gl.uniform1i(uniform('starfield'), 7)
  gl.uniform1f(starGain, 0)
  // 延後的地表、雲與銀河的淡入程度（sky.frag 的 arrive），1 為完整顯示。
  const arrive = uniform('arrive')
  gl.uniform3f(arrive, 1, 1, 1)
  let starfield: Starfield | undefined
  // 銀河依真實天球座標畫進畫面外緩衝（galaxy.ts），首頁著色器在 TEXTURE8 逐像素取樣；milky.webp 在 TEXTURE5。
  const galaxy = createGalaxy(gl, 5)
  gl.useProgram(program)
  gl.uniform1i(uniform('milkyway'), 8)
  // 入夜後銀河的增益：medium 為預設，網址加 ?milky=bright 切換。白天與暮光維持原本的亮度。
  gl.uniform1f(uniform('milkyGain'), milkyGain[new URLSearchParams(location.search).get('milky') === 'bright' ? 'bright' : 'medium'])
  /*
   * 每一幀只有星光閃爍與流星在變，其餘的天空只隨時刻改變。時刻、尺寸或場景改變時，把不含星與流星的天空
   * 連同「星與流星透出多少」畫進畫面外緩衝（stage 1，TEXTURE9）；其餘的幀由另一個小著色器取樣這張緩衝、
   * 再加上星與流星，不重跑地球、月面與大氣。用獨立的著色器而不是分支，軟體繪製時才不會兩邊都執行。
   * 緩衝是 RGBA8：沒有星光與流星的像素與整張重畫逐像素相同，有星光的像素最多差 1/255。
   * 合成用的著色器或緩衝建立失敗時，每一幀都整張重畫（stage 0）。
   */
  const stage = uniform('stage')
  const still = gl.createTexture()!
  const stillBuffer = gl.createFramebuffer()!
  let stillKey = '', stillSize = '', stillReady = false
  let compose: WebGLProgram | undefined
  try {
    compose = compile(gl, composite)
    linked(gl, compose)
  } catch {
    compose = undefined
  }
  const at = (name: string) => gl.getUniformLocation(compose!, name)
  if (compose) {
    gl.useProgram(compose)
    gl.uniform1i(at('starfield'), 7)
    gl.uniform1i(at('still'), 9)
    gl.useProgram(program)
  }
  // 自動降級時降低畫布解析度的倍率（controls.ts 決定）。
  let quality = 1
  /*
   * seconds 是背景動畫累計的秒數，只在動畫迴圈執行時前進（首頁在畫面內、分頁在前景、背景沒有暫停、
   * 未偏好減少動態效果），星光閃爍與流星都依它計算，條件不成立時跟著停住。
   *
   * 流星（sky.frag 的 trail；著色器原始碼會原樣送到瀏覽器，說明寫在這裡）：
   * - 時間每 7 秒一格，約一半的格子在格內第 1～5 秒的隨機時刻劃過一顆，平均十幾秒一顆、間隔不固定，
   *   每顆 0.8 秒播完。第一格（動畫開始後 7 秒內）沒有流星，偏好減少動態效果時停在 0 秒，不會出現。
   * - 起點在名字與職稱兩側：x 為寬度的 8%～22%（或對稱的另一側），y 為天空上緣下方 30～95px，
   *   往外下方劃出畫面，不經過名字、職稱、簡介與幽靈的對話框。
   * - 只在入夜後出現：太陽低於地平線 8° 開始淡入，12° 以下完整；整體亮度乘上 0.6，只是一道淡淡的光。
   *
   * 終端機的 `sky meteor` 不改排程，只把流星的時間挪到某一顆出現前 0.3 秒（星光閃爍的時間不動），之後照常往下走。
   * meteors 是兩顆的時刻，一左一右輪流；取的是著色器亂數算出來會出現、而且下一顆離得夠遠的格子（第 22 與第 16 格）。
   * 改動 trail 的亂數或時間時要重新挑選。
   */
  const meteors = [155.7, 114.1]
  let shift = 0
  function meteor() {
    shift = meteors[0] - lastSeconds
    meteors.reverse()
  }
  let lastView: View | undefined, lastSeconds = 0
  function draw(view: View, seconds: number) {
    lastView = view
    lastSeconds = seconds
    const milkyway = galaxy.render(view.width, canvas.clientHeight, canvas.width, canvas.height)
    gl.useProgram(program)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.activeTexture(gl.TEXTURE8)
    gl.bindTexture(gl.TEXTURE_2D, milkyway)
    if (starfield) {
      // 先把星點與星座連線畫進同尺寸的畫面外緩衝，再由首頁著色器逐像素取樣。
      const texture = starfield.render(seconds, { width: view.width, height: canvas.clientHeight, pixelWidth: canvas.width, pixelHeight: canvas.height })
      gl.useProgram(program)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.activeTexture(gl.TEXTURE7)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1f(starGain, starfield.gain())
    }
    gl.uniform4f(ground, view.radius, view.base + view.radius, bleed, seconds + shift)
    const key = canvas.width + ',' + canvas.height + ',' + view.radius + ',' + view.base
    if (compose && key !== stillKey) {
      const size = canvas.width + ',' + canvas.height
      gl.activeTexture(gl.TEXTURE9)
      gl.bindTexture(gl.TEXTURE_2D, still)
      if (size !== stillSize) {
        stillSize = size
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, stillBuffer)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, still, 0)
        stillReady = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
      }
      if (stillReady) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, stillBuffer)
        gl.uniform1i(stage, 1)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      stillKey = key
    }
    if (compose && stillReady) {
      gl.useProgram(compose)
      gl.uniform4f(at('ground'), view.radius, view.base + view.radius, bleed, seconds + shift)
      gl.uniform1f(at('starGain'), starfield ? starfield.gain() : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.useProgram(program)
    } else {
      gl.uniform1i(stage, 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
  /**
   * 下載進站時延後的貼圖。換上一張後讓畫面外緩衝重畫（銀河緩衝與不含星光的天空），再由 arrived 安排重畫。
   */
  function complete(arrived: () => void, instant: () => boolean) {
    void more((name) => {
      if (name === 'stars') galaxy.refresh()
      stillKey = ''
      const layer = fadingLayers.indexOf(name)
      if (layer >= 0 && !instant()) fadeIn(layer, arrived, instant)
      else arrived()
    })
  }
  /**
   * 延後的地表、雲與銀河到齊後在 0.6 秒內淡入，不會突然出現。只有淡入期間每一幀重畫不含星光的天空，幾層同時淡入時共用同一個迴圈。
   * 偏好減少動態效果、暫停背景、自動降到第二級、首頁不在畫面上或分頁在背景時（instant 為真），直接換上；淡入途中變成這些狀態也立刻完成。
   */
  const fadingLayers = ['worldmap', 'clouds', 'stars']
  const progress = [1, 1, 1], begun = [0, 0, 0]
  let fading = false, faded = () => {}, skip = () => false
  function setArrive() {
    gl.useProgram(program)
    gl.uniform3f(arrive, ...progress.map(k => k * k * (3 - 2 * k)) as [number, number, number])
  }
  function fadeIn(layer: number, done: () => void, instant: () => boolean) {
    progress[layer] = begun[layer] = 0
    faded = done
    skip = instant
    setArrive()
    if (!fading) {
      fading = true
      requestAnimationFrame(fadeStep)
    }
  }
  function fadeStep(t: number) {
    if (!alive()) return
    const now = skip()
    let running = false
    for (let i = 0; i < progress.length; i++) {
      if (progress[i]! >= 1) continue
      begun[i] ||= t
      progress[i] = now ? 1 : Math.min(1, (t - begun[i]!) / 600)
      if (progress[i]! < 1) running = true
    }
    setArrive()
    stillKey = ''
    if (running) {
      if (lastView) draw(lastView, lastSeconds)
      requestAnimationFrame(fadeStep)
    } else {
      fading = false
      faded()
    }
  }
  /** 接上延後載入的星空。建立失敗時維持沒有星的天空。 */
  function attach(field: Stars) {
    try {
      starfield = field.bind(gl)
      galaxy.cover(starfield.cover)
    } catch {
      starfield = undefined
      gl.useProgram(program)
      gl.uniform1f(starGain, 0)
    }
  }
  function update(view: View, earth: ReturnType<typeof globe>, sky: Scene, date: Date, site: Observer) {
    const { width } = view, height = canvas.clientHeight
    const density = Math.min(devicePixelRatio || 1, 1.55, 1760 / width) * quality
    const w = Math.round(width * density), h = Math.round(height * density)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    const { sun, moon, lib, light, phase } = sky
    const elapsed = +date - Date.parse('2026-12-14T16:50:00+08:00')
    const depth = phase * 2 - 1
    const planar = Math.sqrt(Math.max(0, 1 - depth * depth))
    gl.uniform2f(uniform('size'), width, height)
    gl.uniform4f(uniform('globeAngles'), earth.lon, earth.lat, sky.longitude, sky.latitude)
    gl.uniform1f(uniform('cloudDrift'), elapsed / 2592000000 % 1)
    gl.uniform2f(uniform('solarGlow'), sky.scale, Number(sun.visible || (!sun.above && Math.abs(sun.az - 180) <= 130)))
    gl.uniform4f(uniform('rot'), lib.elon * rad, lib.elat * rad, sky.roll, phase)
    gl.uniform3f(uniform('sunlight'), planar * Math.cos(light), planar * Math.sin(light), depth)
    gl.uniform4f(uniform('sol'), sun.x, sun.y, sun.alt, sun.radius)
    gl.uniform4f(uniform('luna'), moon.x, moon.y, moon.alt, moon.radius)
    if (compose) {
      // 合成時計算星與流星所需的參數。
      gl.useProgram(compose)
      gl.uniform2f(at('size'), width, height)
      gl.uniform4f(at('rot'), lib.elon * rad, lib.elat * rad, sky.roll, phase)
      gl.uniform4f(at('sol'), sun.x, sun.y, sun.alt, sun.radius)
      gl.uniform4f(at('luna'), moon.x, moon.y, moon.alt, moon.radius)
      gl.useProgram(program)
    }
    galaxy.place(view, site, date)
    stillKey = ''
  }
  /** 自動降級：之後的 update 以較低的解析度建立畫布。 */
  function lower(factor: number) {
    quality = factor
  }
  return { update, draw, attach, lower, complete, meteor }
}

/** 天空原型的延續層所需的畫面參數，座標以 CSS 像素、y 向下計。 */
export type NightFrame = {
  width: number
  height: number
  ground: [radius: number, centerY: number]
  sol: [x: number, y: number, altitude: number]
  inField: boolean
  scale: number
  luna: [x: number, y: number, altitude: number, radius: number]
  rot: [longitude: number, latitude: number, roll: number, phase: number]
  light: number
  globe: [number, number, number, number]
  spin: number
  drift: number
  band: [strength: number, angle: number]
  /** 畫面上各區塊的文字範圍，最多 8 個：left, right, top, bottom。 */
  veils: [left: number, right: number, top: number, bottom: number][]
  lunar: [fade: number, brightness: number, cap: number, dawn: number]
  /** 自動降級後的解析度倍率。 */
  quality: number
}

// 延續層沿用首頁著色器的月球、地球與銀河函式，只替換 main。main 由呼叫端傳入，留在延後載入的模組裡。
export async function createNightSurface(canvas: HTMLCanvasElement, night: string) {
  const { gl, uniform } = await build(canvas, library + night, { albedo, terrain, worldmap, nightmap, clouds, stars }, { worldmap: 1024, nightmap: 1024, clouds: 1024 }, true)
  const names = ['size', 'ground', 'sol', 'solarGlow', 'luna', 'rot', 'sunlight', 'globeAngles', 'spin', 'cloudDrift', 'band', 'veils', 'veilCount', 'lunar', 'terminatorSoftness'] as const
  const at = Object.fromEntries(names.map(name => [name, uniform(name)])) as Record<typeof names[number], WebGLUniformLocation | null>
  // 延續層的貼圖一律到齊才建立，不需要淡入。
  gl.uniform3f(uniform('arrive'), 1, 1, 1)
  return {
    canvas,
    draw(f: NightFrame) {
      // 月面在高解析螢幕上需要接近原生的密度，否則明暗交界會出現階梯；整片只在捲動時重畫。
      const density = Math.min(devicePixelRatio || 1, 1.5, 2400 / f.width) * f.quality
      const w = Math.round(f.width * density), h = Math.round(f.height * density)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      const depth = f.rot[3] * 2 - 1
      const planar = Math.sqrt(Math.max(0, 1 - depth * depth))
      gl.uniform2f(at.size, f.width, f.height)
      gl.uniform4f(at.ground, f.ground[0], f.ground[1], 0, 0)
      gl.uniform4f(at.sol, f.sol[0], f.sol[1], f.sol[2], 0)
      gl.uniform2f(at.solarGlow, f.scale, Number(f.inField))
      gl.uniform4f(at.luna, ...f.luna)
      gl.uniform4f(at.rot, ...f.rot)
      gl.uniform3f(at.sunlight, planar * Math.cos(f.light), planar * Math.sin(f.light), depth)
      gl.uniform4f(at.globeAngles, ...f.globe)
      gl.uniform1f(at.spin, f.spin)
      gl.uniform1f(at.cloudDrift, f.drift)
      gl.uniform2f(at.band, ...f.band)
      const veils = new Float32Array(32)
      f.veils.slice(0, 8).forEach((veil, i) => veils.set(veil, i * 4))
      gl.uniform4fv(at.veils, veils)
      gl.uniform1i(at.veilCount, Math.min(8, f.veils.length))
      gl.uniform1f(at.terminatorSoftness, .08)
      gl.uniform4f(at.lunar, ...f.lunar)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    /** 讀回指定區域（CSS 像素）最亮的相對亮度，用來量測文字對比。必須在 draw 之後同一個工作內呼叫。 */
    brightest(x0: number, y0: number, x1: number, y1: number) {
      const k = canvas.width / canvas.clientWidth
      const x = Math.max(0, Math.floor(x0 * k)), y = Math.max(0, Math.floor(canvas.height - y1 * k))
      const w = Math.min(canvas.width - x, Math.ceil((x1 - x0) * k)), h = Math.min(canvas.height - y, Math.ceil((y1 - y0) * k))
      if (w <= 0 || h <= 0) return 0
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      const lin = (v: number) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }
      let max = 0
      for (let i = 0; i < pixels.length; i += 4) {
        max = Math.max(max, .2126 * lin(pixels[i]) + .7152 * lin(pixels[i + 1]) + .0722 * lin(pixels[i + 2]))
      }
      return max
    },
  }
}

export type NightSurface = Awaited<ReturnType<typeof createNightSurface>>
