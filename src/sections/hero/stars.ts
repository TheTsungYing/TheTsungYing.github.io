import { Atmosphere, Body, Equator, Horizon, Illumination, Rotation_EQJ_HOR } from 'astronomy-engine'
import type { Observer } from 'astronomy-engine'
import type { SiteContent } from '../../data/content'
import { readText } from '../text'
import { apparentAltitude, direction, limit, rad } from './sky'
import type { Direction, Scene, View } from './sky'
import catalogue from './assets/stars.bin?url'

/*
 * 首頁天空的真實星空：亮星、星座連線與五顆肉眼可見的行星。首頁天空建立後才延後載入這個模組與星表。
 *
 * 位置：星表是 J2000 赤經赤緯的單位向量，每次時刻或觀測點改變時以 Astronomy Engine 的
 * Rotation_EQJ_HOR 算一次旋轉矩陣（含歲差與章動），轉到觀測點的地平座標，再套用與太陽、月亮相同的
 * 標準大氣折射（apparentAltitude），最後用首頁既有的 view.project() 投影。行星以 Equator（含光行差與
 * 觀測點視差）與 Horizon 計算，同樣套用相同的折射。自行與周年光行差（約 20″）不計，在畫面上小於一個像素。
 *
 * 繪製：星點、行星與星座連線畫進一張與天空畫布同尺寸的畫面外緩衝（點精靈與細長四邊形，相加混色），
 * 首頁的片段著色器以 texelFetch 取同一個像素，放在原本隨機亮點的位置。因此標題後方的壓暗、白天的亮度、
 * 太陽與月亮的遮蔽、地球弧線以下不畫星都沿用原本的規則，片段著色器也不必逐一迴圈所有星。
 */

const params = new URLSearchParams(location.search)
/**
 * 星點的亮度等級。medium 為預設；網址加 ?stars=bright 切換到較亮的一級。
 * limit：900px 以上顯示到幾等星（星表收錄到 5.5 等）；narrow：320px 時顯示到幾等星，中間線性變化。
 * 窄螢幕把 260° 的天空壓進很窄的寬度，星會擠成一片，所以極限星等較淺。
 * peak、sigma、glow：視星等對應到亮點的峰值、高斯半徑（CSS 像素）與亮星的光暈強度。
 */
type Tier = 'medium' | 'bright'
const tiers = {
  medium: { limit: 5.2, narrow: 4.3, peak: [.5, .6], sigma: [.85, 2.2, 1.5], glow: [.1, .36] },
  bright: { limit: 5.5, narrow: 4.6, peak: [.62, .5], sigma: [.95, 2.6, 1.4], glow: [.13, .46] },
} as const
const tier = tiers[(params.get('stars') === 'bright' ? 'bright' : 'medium') satisfies Tier]
/** 亮度對應的參考星等：固定不隨螢幕寬度改變，同一顆星在各種寬度看起來一樣亮。 */
const reference = 4.8
const limitFor = (width: number) => tier.narrow + (tier.limit - tier.narrow) * Math.min(1, Math.max(0, (width - 320) / 580))
/** 星座連線與名稱的預設：faint 平時極淡地常駐、游標靠近時加亮（乙，預設）；hover 只在游標靠近時出現（甲），網址加 ?lines=hover 切換。 */
type LineMode = 'hover' | 'faint'
const lineMode: LineMode = params.get('lines') === 'hover' ? 'hover' : 'faint'
const restingLevel = lineMode === 'faint' ? .3 : 0
/** 比這個寬度窄時，常駐的只有連線；星座名稱只在游標靠近或輕點時出現，避免名稱擠成一片。 */
const crowded = 640
const fade = 200
const bleed = 230

type Sky = SiteContent['sky']
/**
 * 天體名稱，由 Horizon.astro 在建置時以 JSON 寫進 #horizon 的 data-names（該語言的 src/data/sky.ts）。
 * 只是畫面上的裝飾標示，對輔助技術隱藏。
 */
export interface SkyNames {
  readonly planets: Sky['planetNames']
  readonly constellations: Sky['constellationNames']
  readonly deepSky: Sky['deepSkyNames']
}
type Planet = keyof Sky['planetNames']
type Constellation = keyof Sky['constellationNames']
const planets: { body: Body, key: Planet, color: [number, number, number] }[] = [
  { body: Body.Venus, key: 'Venus', color: [1, .97, .9] },
  { body: Body.Jupiter, key: 'Jupiter', color: [1, .93, .82] },
  { body: Body.Mars, key: 'Mars', color: [1, .6, .4] },
  { body: Body.Saturn, key: 'Saturn', color: [1, .87, .6] },
  { body: Body.Mercury, key: 'Mercury', color: [.95, .88, .8] },
]

/*
 * 深空天體：台中緯度升得起來、黑暗天空下肉眼看得到的星團、星雲與星系。座標為 J2000。
 * 出處：座標、大小（角直徑，弧分）與方位角取自 OpenNGC（昴宿取自其 addendum 的 Mel 022）；
 * 視星等取自 OpenNGC，半人馬座 ω 與武仙座大星團改用 Harris（2010）球狀星團表的總星等 V_t。
 * glow 為 false 的天體（昴宿）成員星已在星表裡畫出，只加名稱，不再疊一層光。
 * 有多個部分的天體（英仙座雙星團）各畫一團光，名稱放在中間。
 */
type DeepKey = keyof Sky['deepSkyNames']
type Sexagesimal = readonly [number, number, number]
type DeepPart = { ra: Sexagesimal, dec: Sexagesimal, mag: number, major: number, minor?: number, angle?: number }
const deepSky: { key: DeepKey, host?: Constellation, glow: boolean, parts: DeepPart[] }[] = [
  { key: 'M31', host: 'And', glow: true, parts: [{ ra: [0, 42, 44.35], dec: [41, 16, 8.6], mag: 3.44, major: 177.83, minor: 69.66, angle: 35 }] },
  { key: 'M42', host: 'Ori', glow: true, parts: [{ ra: [5, 35, 16.48], dec: [-5, 23, 22.8], mag: 4, major: 90, minor: 60 }] },
  { key: 'M45', host: 'Tau', glow: false, parts: [{ ra: [3, 47, 28.6], dec: [24, 6, 19], mag: 1.2, major: 150 }] },
  { key: 'M44', host: 'Cnc', glow: true, parts: [{ ra: [8, 40, 22.2], dec: [19, 40, 19.4], mag: 3.1, major: 108.6 }] },
  {
    key: 'DoubleCluster', host: 'Per', glow: true, parts: [
      { ra: [2, 18, 58.56], dec: [57, 7, 2.1], mag: 3.7, major: 14.4 },
      { ra: [2, 22, 32.1], dec: [57, 8, 38.8], mag: 3.8, major: 10.5 },
    ],
  },
  { key: 'M8', host: 'Sgr', glow: true, parts: [{ ra: [18, 3, 41.27], dec: [-24, 22, 48.6], mag: 5.8, major: 45, minor: 30 }] },
  { key: 'M7', host: 'Sco', glow: true, parts: [{ ra: [17, 53, 51.18], dec: [-34, 47, 34.2], mag: 3.3, major: 22.2 }] },
  { key: 'OmegaCen', glow: true, parts: [{ ra: [13, 26, 45.89], dec: [-47, 28, 36.7], mag: 3.68, major: 27 }] },
  { key: 'M13', host: 'Her', glow: true, parts: [{ ra: [16, 41, 41.63], dec: [36, 27, 40.7], mag: 5.78, major: 16.5 }] },
]
const deepParts = deepSky.reduce((n, d) => n + (d.glow ? d.parts.length : 0), 0)
// 第一個數為負時整個值為負；赤經 0 時的 0 也要當成正值。
const sexagesimal = ([a, b, c]: Sexagesimal) => (a < 0 ? -1 : 1) * (Math.abs(a) + b / 60 + c / 3600)
/**
 * 深空天體的亮度等級：medium 為預設，網址加 ?deep=bright 切換到較亮的一級。數值是 3.5 等天體的峰值，畫進銀河緩衝，
 * 之後與銀河一起乘上夜間增益、受月光沖淡。峰值只依星等決定（差距壓成一半），不依面積攤薄：照實際的面亮度，
 * 大的天體（仙女座星系）會淡到看不見。
 */
const deepGain = params.get('deep') === 'bright' ? .15 : .085
/**
 * 光團的大小（示意）：以角直徑當作高斯半徑，約是真實大小的四倍；真實大小在 1280 寬時只有幾個像素，看不出是一團光。
 * 短軸至少是長軸的一半（天空上與畫面上都是），仙女座星系才是一團拉長的霧而不是一條線。小於最小高斯半徑（CSS 像素）時攤開成一小團。
 */
const deepSize = 1
const deepFlat = .5
const deepSpread = 9

type Point = { x: number, y: number }
type Box = { left: number, top: number, right: number, bottom: number }

/** 畫布的尺寸與密度，由 render.ts 在每次繪製時提供。 */
export type Frame = { width: number, height: number, pixelWidth: number, pixelHeight: number }

/** 某一個 WebGL 2 環境裡的星空資源。環境遺失後重建首頁天空時，由新的環境再建立一份。 */
export type Starfield = {
  /** 把星點與連線畫進畫面外緩衝，回傳給首頁著色器取樣的貼圖。 */
  render(seconds: number, frame: Frame): WebGLTexture
  /** 星空整體的亮度，載入後從 0 淡入到 1。 */
  gain(): number
  /** 在銀河緩衝已綁定、剛畫完銀河時呼叫：以相加混色畫上深空天體的光團。 */
  cover(width: number, height: number): void
}

// B−V 與顏色：偏藍、白、黃白、橘、橘紅。比真實的星色略飽和，讓差別在小點上也看得出來。
const palette: [number, number, number, number][] = [
  [-.35, .6, .72, 1],
  [0, .8, .87, 1],
  [.35, 1, .98, .95],
  [.65, 1, .91, .78],
  [1.05, 1, .8, .58],
  [1.5, 1, .69, .44],
  [2, 1, .6, .36],
]
function tint(bv: number): [number, number, number] {
  const i = Math.max(1, palette.findIndex(([at]) => at >= bv))
  if (bv >= palette[palette.length - 1][0]) return palette[palette.length - 1].slice(1) as [number, number, number]
  const a = palette[i - 1], b = palette[i]
  const t = Math.max(0, (bv - a[0]) / (b[0] - a[0]))
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]
}

// 視星等對應到亮點的峰值與大小（CSS 像素的高斯半徑）。
function brightness(magnitude: number) {
  const t = Math.min(1.25, Math.max(0, (reference + .35 - magnitude) / (reference + 1.8)))
  const [base, curve] = tier.peak, [small, grow, power] = tier.sigma
  return { peak: base + (1 - base) * Math.min(1, t) ** curve, sigma: small + grow * t ** power }
}

// Kasten & Young（1989）的大氣質量，以 0.2 等／大氣質量估計消光，地平線附近的星較暗。
function extinction(altitude: number) {
  const h = Math.max(0, altitude)
  return .2 * (1 / (Math.sin(h * rad) + .50572 * (h + 6.07995) ** -1.6364) - 1)
}

/**
 * 低空偏紅：大氣對藍光的消光比紅光多，接近地平線的星略偏黃紅。以消光量（大氣質量）決定幅度，
 * 地平線附近藍色剩 76%、綠色剩 91%；高度 12° 起逐漸收掉，20° 以上不變。幅度刻意壓低，只在對照時看得出來。
 */
function redden(altitude: number, loss = extinction(altitude)): [number, number, number] {
  const k = Math.min(1, Math.max(0, (altitude - 12) / 8))
  const a = Math.min(1, loss / 1.8) * (1 - k * k * (3 - 2 * k))
  return [1, 1 - .09 * a, 1 - .24 * a]
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? '')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? '')
  return program
}

const header = `#version 300 es
precision highp float;
uniform vec3 frame;   // CSS width, height, bleed above the sky box
uniform float density; // device pixels per CSS pixel
vec4 place(vec2 p){ return vec4(p.x/frame.x*2.-1., 1.-(p.y+frame.z)/frame.y*2., 0., 1.); }
`

const pointVertex = header + `
uniform float time;
layout(location=0) in vec2 position;
layout(location=1) in vec4 look;   // rgb, peak
layout(location=2) in vec2 shape;  // gaussian radius in CSS px, twinkle phase (< 0: steady)
out vec3 light;
out float sigma;
out float span;
void main(){
  gl_Position=place(position);
  float twinkle=shape.y<0.?1.:.84+.12*sin(time*(.9+fract(shape.y)*2.)+shape.y*110.)+.04*sin(time*4.071+shape.y*61.3);
  sigma=max(.62,shape.x*density);
  span=ceil(sigma*9.)+1.;
  gl_PointSize=span;
  light=look.rgb*look.a*twinkle;
}`

const pointFragment = `#version 300 es
precision highp float;
uniform float density;
uniform vec2 glowRange; // faint glow for every point, extra glow for the brightest
in vec3 light;
in float sigma;
in float span;
out vec4 color;
void main(){
  vec2 d=(gl_PointCoord-.5)*span;
  float r2=dot(d,d)/(sigma*sigma);
  // Brighter points carry a wider, faint glow so the first-magnitude stars read at a glance.
  float glow=glowRange.x+glowRange.y*smoothstep(1.,2.4,sigma/density);
  color=vec4(light*(exp(-r2)+glow*exp(-sqrt(r2)*.75)),0.);
}`

const lineVertex = header + `
uniform float levels[32];
layout(location=0) in vec2 position;
layout(location=1) in vec2 edge;   // distance from the centre line in CSS px, constellation index
out float across;
out float level;
void main(){
  gl_Position=place(position);
  across=edge.x*density;
  level=levels[int(edge.y)];
}`

const lineFragment = `#version 300 es
precision highp float;
uniform float density;
in float across;
in float level;
out vec4 color;
void main(){
  float half_=.42*density;
  float coverage=clamp(half_+.5-abs(across),0.,1.);
  color=vec4(vec3(.5,.62,.84)*.62*level*coverage,0.);
}`

const deepVertex = header + `
layout(location=0) in vec2 position;
layout(location=1) in vec2 local; // offset from the centre in gaussian radii
layout(location=2) in vec3 tone;  // colour times peak
out vec2 spread;
out vec3 light;
void main(){
  gl_Position=place(position);
  spread=local;
  light=tone;
}`

const deepFragment = `#version 300 es
precision highp float;
in vec2 spread;
in vec3 light;
out vec4 color;
void main(){
  vec3 v=light*exp(-.5*dot(spread,spread));
  // The buffer has 8 bits per channel and the night gain scales it up several times: round up or down at random
  // so the faint edge of the glow turns into fine grain instead of rings.
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  color=vec4(floor(v*255.+n)/255.,0.);
}`

type Figure = { key: Constellation, name: string, segments: [number, number][] }

async function read(constellationNames: SkyNames['constellations']) {
  const response = await fetch(catalogue)
  if (!response.ok) throw new Error('stars.bin ' + response.status)
  const view = new DataView(await response.arrayBuffer())
  const tag = String.fromCharCode(...[0, 1, 2, 3].map(i => view.getUint8(i)))
  if (tag !== 'STR1') throw new Error('stars.bin format')
  const total = view.getUint16(4, true), groups = view.getUint16(6, true)
  const ux: number[] = [], uy: number[] = [], uz: number[] = [], magnitude: number[] = [], color: number[] = []
  let at = 8
  for (let i = 0; i < total; i++, at += 6) {
    const ra = view.getUint16(at, true) / 65536 * 2 * Math.PI
    const dec = view.getInt16(at + 2, true) / 32767 * Math.PI / 2
    ux.push(Math.cos(dec) * Math.cos(ra))
    uy.push(Math.cos(dec) * Math.sin(ra))
    uz.push(Math.sin(dec))
    magnitude.push(view.getUint8(at + 4) / 20 - 2)
    color.push(...tint(view.getInt8(at + 5) / 50))
  }
  const figures: Figure[] = []
  for (let g = 0; g < groups; g++) {
    const key = String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2)) as Constellation
    const count = view.getUint8(at + 3)
    at += 4
    const segments: [number, number][] = []
    for (let s = 0; s < count; s++, at += 4) segments.push([view.getUint16(at, true), view.getUint16(at + 2, true)])
    if (key in constellationNames) figures.push({ key, name: constellationNames[key], segments })
  }
  return { total, ux, uy, uz, magnitude, color, figures }
}

/**
 * 載入星表並建立星空。root 是首頁區塊，用來接收游標與觸控；redraw 在淡入淡出時重畫天空。
 * 失敗時拋出例外，首頁天空維持沒有星的狀態。
 */
export async function loadStars(root: HTMLElement, redraw: () => void) {
  const { planets: planetNames, constellations, deepSky: deepSkyNames } = readText<SkyNames>(root, 'names')
  const data = await read(constellations)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sky = root.querySelector<HTMLElement>('#sky')!
  const names = root.querySelector<HTMLElement>('#skyNames')!
  // 星表依亮度排序，前 count 顆就是要顯示的星。
  const count = data.magnitude.findIndex(m => m > tier.limit) < 0 ? data.total : data.magnitude.findIndex(m => m > tier.limit)
  const phase = Array.from({ length: count }, (_, i) => (Math.sin(i * 12.9898) * 43758.5453) % 1 + 1)

  // 每顆星與行星 8 個浮點數：x, y, r, g, b, peak, sigma, phase。
  const points = new Float32Array((count + planets.length) * 8)
  let pointCount = 0
  // 星的螢幕位置與是否在地平線上，給星座連線與游標判斷使用。
  const screen = new Float32Array(count * 2)
  const visible = new Uint8Array(count)
  const lineVertices = new Float32Array(data.figures.reduce((n, f) => n + f.segments.length, 0) * 6 * 4)
  let lineCount = 0
  let version = 0
  const levels = new Float32Array(32).fill(restingLevel)
  let active: Constellation | undefined
  let animation = 0
  const loadedAt = performance.now()

  let view: View | undefined
  let bodies: { sun: Scene['sun'], moon: Scene['moon'] } | undefined
  let night = 1
  const planetSpots: { key: Planet, x: number, y: number }[] = []
  // 深空天體的光團：每個部分 6 個頂點，每個頂點 x, y, s, t（以高斯半徑為單位的位置）, r, g, b。
  const deepVertices = new Float32Array(deepParts * 6 * 7)
  let deepCount = 0
  const deepSpots: { key: DeepKey, host?: Constellation, x: number, y: number, reach: number, opacity: number }[] = []

  function place(date: Date, site: Observer, current: View, scene: Scene) {
    view = current
    bodies = { sun: scene.sun, moon: scene.moon }
    // 與著色器相同：白天的星與名稱留約四分之一的亮度。
    const day = Math.min(1, Math.max(0, (scene.sun.alt + 10) / 36))
    night = 1 - .76 * day * day * (3 - 2 * day)
    const r = Rotation_EQJ_HOR(date, site).rot
    const density = Atmosphere(site.height).density
    pointCount = 0
    const push = (p: Point, rgb: ArrayLike<number>, offset: number, altitude: number, magnitude: number, twinkle: number) => {
      const loss = extinction(altitude)
      const { peak, sigma } = brightness(magnitude + loss)
      const [r, g, b] = redden(altitude, loss)
      points.set([p.x, p.y, rgb[offset] * r, rgb[offset + 1] * g, rgb[offset + 2] * b, peak, sigma, twinkle], pointCount * 8)
      pointCount++
    }
    const toScreen = (dir: Direction) => current.project(dir)
    const cut = limitFor(current.width)
    for (let i = 0; i < count; i++) {
      if (data.magnitude[i] > cut) {
        visible.fill(0, i)
        break
      }
      const x = data.ux[i], y = data.uy[i], z = data.uz[i]
      const north = r[0][0] * x + r[1][0] * y + r[2][0] * z
      const west = r[0][1] * x + r[1][1] * y + r[2][1] * z
      const up = r[0][2] * x + r[1][2] * y + r[2][2] * z
      const altitude = Math.asin(Math.max(-1, Math.min(1, up))) / rad
      visible[i] = 0
      if (altitude < -1.5) continue
      const apparent = apparentAltitude(altitude, density) * rad
      const level = Math.hypot(north, west) || 1e-9
      const dir = { west: Math.cos(apparent) * west / level, up: Math.sin(apparent), south: -Math.cos(apparent) * north / level }
      if (dir.south < limit) continue
      const p = toScreen(dir)
      screen[i * 2] = p.x
      screen[i * 2 + 1] = p.y
      visible[i] = apparent > 0 ? 1 : 0
      push(p, data.color, i * 3, apparent / rad, data.magnitude[i], phase[i])
    }
    planetSpots.length = 0
    for (const { body, key, color } of planets) {
      const eq = Equator(body, date, site, true, true)
      const { azimuth, altitude } = Horizon(date, site, eq.ra, eq.dec)
      if (altitude < -1.5) continue
      const apparent = apparentAltitude(altitude, density)
      const dir = direction(azimuth, apparent)
      if (dir.south < limit) continue
      const p = toScreen(dir)
      push(p, color, 0, apparent, Illumination(body, date).mag, -1)
      if (apparent > .3) planetSpots.push({ key, ...p })
    }
    // 深空天體：中心與沿長軸、短軸各偏一個高斯半徑的點，都用同一套轉換與投影，畫面上的光團隨投影變形。
    deepCount = 0
    deepSpots.length = 0
    const sky = (v: readonly number[]) => {
      const north = r[0][0] * v[0] + r[1][0] * v[1] + r[2][0] * v[2]
      const west = r[0][1] * v[0] + r[1][1] * v[1] + r[2][1] * v[2]
      const up = r[0][2] * v[0] + r[1][2] * v[1] + r[2][2] * v[2]
      const altitude = apparentAltitude(Math.asin(Math.max(-1, Math.min(1, up))) / rad, density)
      const level = Math.hypot(north, west) || 1e-9
      const cos = Math.cos(altitude * rad)
      const dir = { west: cos * west / level, up: Math.sin(altitude * rad), south: -cos * north / level }
      return { altitude, inside: dir.south >= limit, ...toScreen(dir) }
    }
    // 只在天文暮光結束前後顯示：太陽低於 −9° 開始淡入，−18° 以下完整。
    const dark = 1 - Math.min(1, Math.max(0, (scene.sun.alt + 18) / 9))
    for (const object of deepSky) {
      let sx = 0, sy = 0, shown = 0, reach = 0
      for (const part of object.parts) {
        const ra = sexagesimal(part.ra) * 15 * rad, dec = sexagesimal(part.dec) * rad
        const v = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)]
        const centre = sky(v)
        if (!centre.inside || centre.altitude < 0) continue
        sx += centre.x
        sy += centre.y
        shown++
        // 長軸方向：方位角由北往東量。角直徑當作高斯半徑（見 deepSize）。
        const east = [-Math.sin(ra), Math.cos(ra), 0]
        const up = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)]
        const angle = (part.angle ?? 0) * rad
        const axes = ([[part.major, angle], [Math.max(part.minor ?? part.major, part.major * deepFlat), angle + Math.PI / 2]] as const).map(([size, turn]) => {
          const t = Math.tan(size / 60 * deepSize * rad)
          const q = sky(v.map((c, k) => c + (up[k] * Math.cos(turn) + east[k] * Math.sin(turn)) * t))
          let dx = q.x - centre.x, dy = q.y - centre.y
          const length = Math.hypot(dx, dy)
          if (length < deepSpread) [dx, dy] = length > 1e-6 ? [dx * deepSpread / length, dy * deepSpread / length] : [deepSpread, 0]
          return [dx, dy, Math.max(length, deepSpread)] as const
        })
        const a = axes[0]
        // 視野兩側的投影把天空上下壓扁，光團會被壓成一條線、像流星。短軸改用畫面上與長軸垂直的方向，
        // 長度至少是長軸的 deepFlat 倍。
        const across = Math.abs(-a[1] / a[2] * axes[1][0] + a[0] / a[2] * axes[1][1])
        const minor = Math.max(across, a[2] * deepFlat, deepSpread)
        const b = [-a[1] / a[2] * minor, a[0] / a[2] * minor, minor] as const
        reach = Math.max(reach, a[2] * 2, b[2] * 2)
        if (!object.glow || !dark) continue
        // 峰值依星等與低空消光（見 deepGain）；有多個部分的天體（雙星團）各分一份，合起來與一個天體相當。
        const peak = deepGain * dark * 10 ** (-.2 * (part.mag + extinction(centre.altitude) - 3.5)) / object.parts.length
        const [tr, tg, tb] = redden(centre.altitude)
        const tone = [.92 * tr * peak, .95 * tg * peak, tb * peak]
        const corners = [[-3, -3], [3, -3], [-3, 3], [3, 3]]
        for (const k of [0, 1, 2, 2, 1, 3]) {
          const [s, t] = corners[k]
          deepVertices.set([centre.x + s * a[0] + t * b[0], centre.y + s * a[1] + t * b[1], s, t, ...tone], deepCount * 7)
          deepCount++
        }
      }
      if (shown === object.parts.length && dark > 0) {
        deepSpots.push({ key: object.key, host: object.host, x: sx / shown, y: sy / shown, reach, opacity: dark })
      }
    }
    // 星座連線：兩端都在地平線上才畫，線段兩端各留一小段空隙，不壓在星上。
    lineCount = 0
    data.figures.forEach((figure, g) => {
      for (const [a, b] of figure.segments) {
        if (!visible[a] || !visible[b]) continue
        const ax = screen[a * 2], ay = screen[a * 2 + 1], bx = screen[b * 2], by = screen[b * 2 + 1]
        const length = Math.hypot(bx - ax, by - ay)
        const gap = 4.5
        if (length < gap * 2 + 2) continue
        const dx = (bx - ax) / length, dy = (by - ay) / length
        const sx = ax + dx * gap, sy = ay + dy * gap, ex = bx - dx * gap, ey = by - dy * gap
        const w = 1.4, nx = -dy * w, ny = dx * w
        const corners = [[sx + nx, sy + ny, w], [sx - nx, sy - ny, -w], [ex + nx, ey + ny, w], [ex - nx, ey - ny, -w]]
        for (const k of [0, 1, 2, 2, 1, 3]) {
          lineVertices.set([corners[k][0], corners[k][1], corners[k][2], g], lineCount * 4)
          lineCount++
        }
      }
    })
    version++
    layout()
  }

  // ---- 名稱標示 ----
  const spans = new Map<string, { node: HTMLSpanElement, width: number }>()
  function label(id: string, text: string, kind: 'planet' | 'figure' | 'deep') {
    let entry = spans.get(id)
    if (!entry) {
      const node = document.createElement('span')
      node.className = 'skyName ' + kind
      node.textContent = text
      names.append(node)
      entry = { node, width: node.offsetWidth }
      spans.set(id, entry)
    }
    return entry
  }
  let guards: Box[] = []
  let guardsStale = true
  function measureGuards() {
    const base = sky.getBoundingClientRect()
    const selectors = ['#hero-title', '#hero-title + p', '.language-inline', '.sky-tagline', '.sky-highlight', '.sky-copy', '.actions', '.ghost-spot img', '.ghost-hi', '#instruments .toggles', '#tonight']
    guards = selectors.flatMap(selector => Array.from(root.querySelectorAll(selector), node => {
      const b = node.getBoundingClientRect()
      return { left: b.left - base.left - 6, right: b.right - base.left + 6, top: b.top - base.top - 6, bottom: b.bottom - base.top + 6 }
    })).filter(b => b.right > b.left)
    guardsStale = false
  }
  new ResizeObserver(() => { guardsStale = true; layout() }).observe(root)
  // 「播放今晚」按鈕隱藏的元素量不到大小，不列入避讓。按鈕顯示、隱藏或移動時重新量測。
  const tonight = root.querySelector('#tonight')
  if (tonight) new MutationObserver(() => { guardsStale = true; layout() }).observe(tonight, { attributes: true, attributeFilter: ['hidden', 'style'] })
  void document.fonts.ready.then(() => { guardsStale = true; layout() })

  const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  function fits(box: Box, taken: Box[]) {
    if (!view || box.left < 4 || box.right > view.width - 4 || box.top < 4) return false
    for (const corner of [{ x: box.left, y: box.bottom }, { x: box.right, y: box.bottom }]) {
      if (view.clearance(corner) < 3) return false
    }
    if (disks.some(d => Math.hypot(Math.max(box.left - d.x, 0, d.x - box.right), Math.max(box.top - d.y, 0, d.y - box.bottom)) < d.r)) return false
    return !guards.some(g => overlaps(box, g)) && !taken.some(t => overlaps(box, t))
  }
  // 太陽與月亮：名稱只要不壓到圓盤與明顯的光暈。太陽的光暈較寬。
  let disks: { x: number, y: number, r: number }[] = []
  function layout() {
    if (!view || !bodies) return
    if (guardsStale) measureGuards()
    const taken: Box[] = []
    disks = ([[bodies.sun, 1.8], [bodies.moon, 1.25]] as const).flatMap(([body, k]) => body.visible && body.radius > 0
      ? [{ x: body.x, y: body.y, r: body.radius * k + 3 }] : [])
    const shown = new Map<string, { x: number, y: number, opacity: number }>()
    const height = 13
    for (const spot of planetSpots) {
      const { width } = label(spot.key, planetNames[spot.key], 'planet')
      const options = [{ left: spot.x + 7, top: spot.y - height / 2 }, { left: spot.x - 7 - width, top: spot.y - height / 2 }]
      const choice = options.map(o => ({ ...o, right: o.left + width, bottom: o.top + height })).find(box => fits(box, taken))
      if (!choice) continue
      taken.push(choice)
      shown.set(spot.key, { x: choice.left, y: choice.top, opacity: night })
    }
    // 正在看的星座先排，名稱位置優先給它。
    const order = [...data.figures].sort((a, b) => Number(b.key === active) - Number(a.key === active))
    for (const figure of order) {
      const target = figure.key === active ? 1 : view.width < crowded ? 0 : restingLevel
      if (target === 0) continue
      const stars = [...new Set(figure.segments.flat())].filter(i => visible[i])
      if (stars.length < 3) continue
      const xs = stars.map(i => screen[i * 2]), ys = stars.map(i => screen[i * 2 + 1])
      const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length
      const { width } = label(figure.key, figure.name, 'figure')
      const top = Math.min(...ys), bottom = Math.max(...ys)
      const options = [{ left: cx - width / 2, top: bottom + 10 }, { left: cx - width / 2, top: top - 10 - height }, { left: cx - width / 2, top: cy - height / 2 }]
      const choice = options.map(o => ({ ...o, right: o.left + width, bottom: o.top + height })).find(box => fits(box, taken))
      if (!choice) continue
      taken.push(choice)
      shown.set(figure.key, { x: choice.left, y: choice.top, opacity: target * night })
    }
    /*
     * 深空天體的名稱只在所屬星座正在看（游標靠近或輕點）時出現，排在星座名稱之後，不搶它們的位置。
     * 平時不常駐：名稱多半落在星座最密的地方（例如獵戶座腰帶旁），常駐會蓋住星。
     * 沒有畫連線的星座（半人馬座 ω 星團）沿用星座名稱的常駐規則。
     */
    for (const spot of deepSpots) {
      const target = spot.host ? spot.host === active ? 1 : 0 : view.width < crowded ? 0 : restingLevel
      if (target === 0) continue
      const { width } = label(spot.key, deepSkyNames[spot.key], 'deep')
      const gap = spot.reach + 4
      const options = [
        { left: spot.x + gap, top: spot.y - height / 2 },
        { left: spot.x - gap - width, top: spot.y - height / 2 },
        { left: spot.x - width / 2, top: spot.y + gap },
        { left: spot.x - width / 2, top: spot.y - gap - height },
      ]
      const choice = options.map(o => ({ ...o, right: o.left + width, bottom: o.top + height })).find(box => fits(box, taken))
      if (!choice) continue
      taken.push(choice)
      shown.set(spot.key, { x: choice.left, y: choice.top, opacity: target * spot.opacity })
    }
    for (const [id, { node }] of spans) {
      const spot = shown.get(id)
      if (spot) {
        node.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`
        node.style.opacity = spot.opacity.toFixed(3)
        node.dataset.on = ''
      } else {
        node.style.opacity = '0'
        delete node.dataset.on
      }
    }
    names.dataset.ready = ''
  }

  // ---- 游標與觸控 ----
  function nearest(clientX: number, clientY: number, reach: number) {
    if (!view) return undefined
    const base = sky.getBoundingClientRect()
    const x = clientX - base.left, y = clientY - base.top
    if (view.clearance({ x, y }) < 0) return undefined
    let best: Constellation | undefined, distance = reach
    for (const figure of data.figures) {
      for (const [a, b] of figure.segments) {
        if (!visible[a] || !visible[b]) continue
        const ax = screen[a * 2], ay = screen[a * 2 + 1], bx = screen[b * 2], by = screen[b * 2 + 1]
        const dx = bx - ax, dy = by - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
        const d = Math.hypot(x - ax - t * dx, y - ay - t * dy)
        if (d < distance) { distance = d; best = figure.key }
      }
    }
    return best
  }
  function select(next: Constellation | undefined) {
    if (next === active) return
    active = next
    animate()
  }
  function animate() {
    cancelAnimationFrame(animation)
    const targets = data.figures.map(f => f.key === active ? 1 : restingLevel)
    if (reduced.matches) {
      targets.forEach((t, g) => { levels[g] = t })
      layout()
      redraw()
      return
    }
    const from = Array.from(levels.slice(0, targets.length))
    const start = performance.now()
    layout()
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / fade)
      targets.forEach((t, g) => { levels[g] = from[g] + (t - from[g]) * k })
      redraw()
      animation = k < 1 ? requestAnimationFrame(step) : 0
    }
    animation = requestAnimationFrame(step)
  }
  let pending = 0, pointer = { x: 0, y: 0 }
  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return
    pointer = { x: e.clientX, y: e.clientY }
    pending ||= requestAnimationFrame(() => { pending = 0; select(nearest(pointer.x, pointer.y, 34)) })
  }, { passive: true })
  root.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') select(undefined) })
  // 觸控沒有游標：輕點天空顯示最近的星座，再點一次同一處或別處收起。只聽事件、不阻止預設行為，不影響捲動。
  let down: { x: number, y: number, t: number } | undefined
  root.addEventListener('pointerdown', e => { down = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : undefined }, { passive: true })
  root.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch' || !down) return
    const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && e.timeStamp - down.t < 500
    down = undefined
    if (!tap || (e.target as Element).closest('a, button, input, label, summary, [data-ghost], .ghost-hi')) return
    const hit = nearest(e.clientX, e.clientY, 48)
    select(hit === active ? undefined : hit)
  }, { passive: true })
  root.addEventListener('pointercancel', () => { down = undefined }, { passive: true })

  // 載入後淡入；偏好減少動態效果時直接出現。
  if (!reduced.matches) {
    const rise = () => { redraw(); if (performance.now() - loadedAt < 900) requestAnimationFrame(rise) }
    requestAnimationFrame(rise)
  }
  const gain = () => reduced.matches ? 1 : Math.min(1, (performance.now() - loadedAt) / 800)

  function bind(gl: WebGL2RenderingContext): Starfield {
    const pointProgram = compile(gl, pointVertex, pointFragment)
    const lineProgram = compile(gl, lineVertex, lineFragment)
    const pointUniform = (name: string) => gl.getUniformLocation(pointProgram, name)
    const lineUniform = (name: string) => gl.getUniformLocation(lineProgram, name)
    const pointArray = gl.createVertexArray()!
    const pointBuffer = gl.createBuffer()!
    gl.bindVertexArray(pointArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW)
    for (const [location, size, offset] of [[0, 2, 0], [1, 4, 2], [2, 2, 6]]) {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 32, offset * 4)
    }
    const lineArray = gl.createVertexArray()!
    const lineBuffer = gl.createBuffer()!
    gl.bindVertexArray(lineArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, lineVertices.byteLength, gl.DYNAMIC_DRAW)
    for (const [location, offset] of [[0, 0], [1, 2]]) {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 16, offset * 4)
    }
    gl.bindVertexArray(null)
    const deepProgram = compile(gl, deepVertex, deepFragment)
    const deepArray = gl.createVertexArray()!
    const deepBuffer = gl.createBuffer()!
    gl.bindVertexArray(deepArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, deepBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, deepVertices.byteLength, gl.DYNAMIC_DRAW)
    for (const [location, size, offset] of [[0, 2, 0], [1, 2, 2], [2, 3, 4]]) {
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 28, offset * 4)
    }
    gl.bindVertexArray(null)
    const texture = gl.createTexture()!
    const framebuffer = gl.createFramebuffer()!
    let size = { w: 0, h: 0 }
    let uploaded = -1

    return {
      gain,
      cover(width, height) {
        if (!deepCount) return
        gl.bindBuffer(gl.ARRAY_BUFFER, deepBuffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, deepVertices, 0, deepCount * 7)
        gl.useProgram(deepProgram)
        gl.uniform3f(gl.getUniformLocation(deepProgram, 'frame'), width, height, bleed)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.bindVertexArray(deepArray)
        gl.drawArrays(gl.TRIANGLES, 0, deepCount)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
      },
      render(seconds, frame) {
        if (frame.pixelWidth !== size.w || frame.pixelHeight !== size.h) {
          size = { w: frame.pixelWidth, h: frame.pixelHeight }
          // 首頁著色器的貼圖占用 0～6 號，這張固定綁在 7 號，不改動其他貼圖的綁定。
          gl.activeTexture(gl.TEXTURE7)
          gl.bindTexture(gl.TEXTURE_2D, texture)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size.w, size.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
          for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST)
          gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        }
        if (uploaded !== version) {
          uploaded = version
          gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, points, 0, pointCount * 8)
          gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, lineVertices, 0, lineCount * 4)
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.viewport(0, 0, size.w, size.h)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        const density = size.w / frame.width
        for (const [program, uniform] of [[pointProgram, pointUniform], [lineProgram, lineUniform]] as const) {
          gl.useProgram(program)
          gl.uniform3f(uniform('frame'), frame.width, frame.height, bleed)
          gl.uniform1f(uniform('density'), density)
        }
        gl.useProgram(pointProgram)
        gl.uniform1f(pointUniform('time'), seconds)
        gl.uniform2f(pointUniform('glowRange'), tier.glow[0], tier.glow[1])
        gl.bindVertexArray(pointArray)
        gl.drawArrays(gl.POINTS, 0, pointCount)
        if (lineCount && levels.some(l => l > 0)) {
          gl.useProgram(lineProgram)
          gl.uniform1fv(lineUniform('levels'), levels)
          gl.bindVertexArray(lineArray)
          gl.drawArrays(gl.TRIANGLES, 0, lineCount)
        }
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        return texture
      },
    }
  }

  return { place, bind }
}

export type Stars = Awaited<ReturnType<typeof loadStars>>
