import type { Observer } from 'astronomy-engine'
import { createGalaxy } from './galaxy'
import { rad, taichung } from './sky'
import type { Scene, View } from './sky'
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
  const path = outline((a, b) => {
    const h = a * rad - theta
    const v = Math.sin(b * rad) * Math.sin(phi) + Math.cos(b * rad) * Math.cos(phi) * Math.cos(h)
    return [width / 2 - radius * Math.cos(b * rad) * Math.sin(h), base + radius * (1 - v)]
  })
  return { lon: theta, lat: phi, path, x, y: base + radius * (1 - limb) + depth }
}

type Maps = Record<string, string>

type MilkyLevel = 'medium' | 'bright'
const milkyGain: Record<MilkyLevel, number> = { medium: 5.5, bright: 8 }

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

// 編譯全螢幕三角形與指定的片段著色器，載入貼圖並產生 mipmap。
// limits 依貼圖名稱限制上傳寬度：延續層只看得到地球邊緣，地表、夜燈與雲 1024 寬已足夠，上傳時間約為原尺寸的四分之一。
// gentle 用於捲動途中才建立的延續層：等待著色器在背景編譯完成，貼圖每一幀只上傳一張，避免捲動卡頓。
async function build(canvas: HTMLCanvasElement, source: string, maps: Maps, limits: Record<string, number> = {}, gentle = false) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!context) throw new Error('WebGL 2')
  const gl = context
  const program = gl.createProgram()!
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? '')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  const parallel = gentle && gl.getExtension('KHR_parallel_shader_compile')
  if (parallel) while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await nextFrame()
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? '')
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const images = Object.entries(maps).map(async ([name, url]) => {
    const img = new Image()
    img.src = url
    await img.decode()
    const maxWidth = limits[name] ?? Infinity
    const image = img.naturalWidth > maxWidth
      ? await createImageBitmap(img, { resizeWidth: maxWidth, resizeHeight: Math.round(img.naturalHeight * maxWidth / img.naturalWidth), resizeQuality: 'high' })
      : img
    return { name, image }
  })
  function upload({ name, image }: Awaited<typeof images[number]>, i: number) {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform1i(uniform(name), i)
  }
  if (gentle) {
    for (const [i, image] of images.entries()) {
      upload(await image, i)
      await nextFrame()
    }
  } else await Promise.all(images.map(async (image, i) => upload(await image, i)))
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture')
  return { gl, program, uniform }
}

export async function createSurface(canvas: HTMLCanvasElement) {
  const { gl, program, uniform } = await build(canvas, fragment, { albedo, terrain, worldmap, nightmap, clouds, stars, sunmap })
  const ground = uniform('ground')
  const bleed = 230
  // 真實星空（stars.ts）延後載入；載入前 starGain 為 0，著色器不讀取 starfield。
  const starGain = uniform('starGain')
  gl.uniform1i(uniform('starfield'), 7)
  gl.uniform1f(starGain, 0)
  let starfield: Starfield | undefined
  // 銀河依真實天球座標畫進畫面外緩衝（galaxy.ts），首頁著色器在 TEXTURE8 逐像素取樣；milky.webp 在 TEXTURE5。
  const galaxy = createGalaxy(gl, 5)
  gl.useProgram(program)
  gl.uniform1i(uniform('milkyway'), 8)
  // 入夜後銀河的增益：medium 為預設，網址加 ?milky=bright 切換。白天與暮光維持原本的亮度。
  gl.uniform1f(uniform('milkyGain'), milkyGain[new URLSearchParams(location.search).get('milky') === 'bright' ? 'bright' : 'medium'])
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
   */
  function draw(view: View, seconds: number) {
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
    gl.uniform4f(ground, view.radius, view.base + view.radius, bleed, seconds)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /** 接上延後載入的星空。建立失敗時維持沒有星的天空。 */
  function attach(field: Stars) {
    try {
      starfield = field.bind(gl)
    } catch {
      starfield = undefined
      gl.useProgram(program)
      gl.uniform1f(starGain, 0)
    }
  }
  function update(view: View, earth: ReturnType<typeof globe>, sky: Scene, date: Date, site: Observer) {
    const { width } = view, height = canvas.clientHeight
    const density = Math.min(devicePixelRatio || 1, 1.55, 1760 / width)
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
    galaxy.place(view, site, date)
  }
  return { update, draw, attach }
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
}

// 延續層沿用首頁著色器的月球、地球與銀河函式，只替換 main。main 由呼叫端傳入，留在延後載入的模組裡。
export async function createNightSurface(canvas: HTMLCanvasElement, night: string) {
  const library = fragment.slice(0, fragment.indexOf('void main()'))
  const { gl, uniform } = await build(canvas, library + night, { albedo, terrain, worldmap, nightmap, clouds, stars }, { worldmap: 1024, nightmap: 1024, clouds: 1024 }, true)
  const names = ['size', 'ground', 'sol', 'solarGlow', 'luna', 'rot', 'sunlight', 'globeAngles', 'spin', 'cloudDrift', 'band', 'veils', 'veilCount', 'lunar', 'terminatorSoftness'] as const
  const at = Object.fromEntries(names.map(name => [name, uniform(name)])) as Record<typeof names[number], WebGLUniformLocation | null>
  return {
    canvas,
    draw(f: NightFrame) {
      // 月面在高解析螢幕上需要接近原生的密度，否則明暗交界會出現階梯；整片只在捲動時重畫。
      const density = Math.min(devicePixelRatio || 1, 1.5, 2400 / f.width)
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
