import { Atmosphere, CombineRotation, Refraction, Rotation_EQJ_GAL, Rotation_HOR_EQJ } from 'astronomy-engine'
import type { Observer } from 'astronomy-engine'
import { limit, rad } from './sky'
import type { View } from './sky'

/*
 * 首頁的銀河：把 milky.webp 依真實的天球座標畫到畫面上，投影與星點共用 view.project()。
 *
 * 貼圖的座標系（以貼圖裡的大小麥哲倫雲、獵戶座、天狼星、老人星、心宿二一帶核對）：等距長方的銀道座標，
 * 銀河中心在正中央，銀經往左增加（u = 0.5 − l / 360°），銀緯往下增加（v = 0.5 + b / 180°），
 * 也就是一般銀道圖上下翻轉的版本。
 *
 * 做法：在畫面上鋪一張規則的網格，每個頂點以牛頓法反求 view.project() 的天空方向（不需要投影的解析反函數），
 * 扣掉與星點相同的大氣折射，存成觀測點的地平方向。網格只在畫面尺寸或觀測點改變時重算；時刻改變時只更新一個
 * 地平 → 銀道的旋轉矩陣。片段著色器把地平方向轉成銀經銀緯取樣貼圖，結果畫進與天空畫布同尺寸的畫面外緩衝，
 * 首頁的片段著色器以 texelFetch 取同一個像素，標題後方的壓暗、白天與月光的規則都在那裡處理。
 */

const halfAngle = Math.acos(limit)
const bleed = 230
const step = 18

const vertex = `#version 300 es
uniform vec3 frame; // CSS width, height, bleed above the sky box
layout(location=0) in vec2 position;
layout(location=1) in vec4 sky;   // geometric horizon direction (north, west, up), weight inside the field
out vec3 horizon;
out float inside;
void main(){
  gl_Position=vec4(position.x/frame.x*2.-1.,1.-(position.y+frame.z)/frame.y*2.,0.,1.);
  horizon=sky.xyz;
  inside=sky.w;
}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D stars;
uniform mat3 toGalactic;
in vec3 horizon;
in float inside;
out vec4 color;
const float pi=3.14159265359;
void main(){
  vec3 g=normalize(toGalactic*horizon);
  vec2 uv=vec2(.5-atan(g.y,g.x)/(2.*pi),.5+asin(clamp(g.z,-1.,1.))/pi);
  // Level of detail from the angular size of one pixel, so the longitude seam does not pick the coarsest mip.
  // Two levels softer than the texture's own resolution: the dust lanes stay, the texture's point stars do not.
  // Near the left and right edges the projection squeezes the sky sideways and stretches it vertically;
  // extra blur there keeps the texture's detail from turning into vertical streaks.
  float dx=length(dFdx(g)),dy=length(dFdy(g));
  float footprint=max(dx,dy)*float(textureSize(stars,0).x)/(2.*pi);
  float stretch=clamp(log2(max(dx,dy)/max(min(dx,dy),1e-6))-1.,0.,2.);
  color=vec4(textureLod(stars,uv,log2(max(footprint,1e-3))+2.+stretch).rgb*inside,1.);
}`

function compile(gl: WebGL2RenderingContext) {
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

/** 投影座標 (u, q) 到天空方向：以正南地平線為中心的等距方位投影，半徑 1 對應 130°。 */
function aim(u: number, q: number) {
  const r = Math.hypot(u, q)
  if (r < 1e-9) return { west: 0, up: 0, south: 1 }
  const angle = r * halfAngle
  return { west: Math.sin(angle) * u / r, up: Math.sin(angle) * q / r, south: Math.cos(angle) }
}

/** 以牛頓法求出投影到 (x, y) 的天空方向（含折射的視方向）；落在視野外時回傳 undefined。 */
function unproject(view: View, x: number, y: number, guess: [number, number]) {
  let [u, q] = guess
  const e = 1e-4
  let clamped = 0
  for (let i = 0; i < 12; i++) {
    const p = view.project(aim(u, q))
    const fx = p.x - x, fy = p.y - y
    if (Math.abs(fx) < .01 && Math.abs(fy) < .01) break
    const pu = view.project(aim(u + e, q)), pq = view.project(aim(u, q + e))
    const a = (pu.x - p.x) / e, b = (pq.x - p.x) / e, c = (pu.y - p.y) / e, d = (pq.y - p.y) / e
    const det = a * d - b * c
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return undefined
    u -= (d * fx - b * fy) / det
    q -= (a * fy - c * fx) / det
    // 牛頓法跑出投影的定義範圍時拉回邊界附近；連續兩次被拉回代表目標點在視野外，提早結束。
    const r = Math.hypot(u, q)
    if (r > 1.2) {
      u *= 1.2 / r
      q *= 1.2 / r
      if (++clamped >= 2) return undefined
    } else clamped = 0
  }
  const p = view.project(aim(u, q))
  if (Math.hypot(p.x - x, p.y - y) > .5) return undefined
  return { u, q }
}

export function createGalaxy(gl: WebGL2RenderingContext, starsUnit: number) {
  const program = compile(gl)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.useProgram(program)
  gl.uniform1i(uniform('stars'), starsUnit)
  const array = gl.createVertexArray()!
  const buffer = gl.createBuffer()!
  const indices = gl.createBuffer()!
  gl.bindVertexArray(array)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8)
  gl.bindVertexArray(null)
  const texture = gl.createTexture()!
  const framebuffer = gl.createFramebuffer()!
  let size = { w: 0, h: 0 }
  let meshKey = ''
  let elementCount = 0
  let matrix = new Float32Array(9)
  let dirty = true
  // 延後載入的星空模組畫在銀河上的深空天體（stars.ts），與銀河同時重畫，沿用銀河的夜間增益與月光規則。
  let overlay: ((width: number, height: number) => void) | undefined

  /** 依畫面寬度、天頂位置與觀測點高度鋪網格。y 從投影的天頂上方到兩側地平線下方。 */
  function mesh(view: View, site: Observer) {
    const key = view.width + ',' + view.ceiling + ',' + site.height
    if (key === meshKey) return
    meshKey = key
    const density = Atmosphere(site.height).density
    const top = view.project(aim(0, 1)).y - step, bottom = view.project(aim(1, -.05)).y + step
    const columns = Math.ceil(view.width / step) + 1, rows = Math.ceil((bottom - top) / step) + 1
    const data = new Float32Array(columns * rows * 6)
    let previousRow: [number, number][] = []
    for (let j = 0; j < rows; j++) {
      const y = top + (bottom - top) * j / (rows - 1)
      const row: [number, number][] = []
      for (let i = 0; i < columns; i++) {
        const x = view.width * i / (columns - 1)
        const guess: [number, number] = row[i - 1] ?? previousRow[i] ?? [2 * x / view.width - 1, .5]
        const hit = unproject(view, x, y, guess)
        const offset = (j * columns + i) * 6
        data[offset] = x
        data[offset + 1] = y
        // 投影範圍外的頂點仍給一個有效方向（邊界上最近的一點），權重為 0，避免內插出零向量。
        const r = Math.hypot(...guess)
        const [u, q] = hit ? [hit.u, hit.q] : r > 1 ? [guess[0] / r, guess[1] / r] : guess
        row.push([u, q])
        const dir = aim(u, q)
        // 視高度扣掉折射得到幾何高度，與星點、日月的折射（只作用在地平線以上）一致。
        const apparent = Math.asin(Math.max(-1, Math.min(1, dir.up))) / rad
        let altitude = apparent
        for (let k = 0; k < 4; k++) altitude = apparent - density * Math.max(0, Refraction('normal', altitude))
        const level = Math.hypot(dir.west, dir.south) || 1e-9
        const cos = Math.cos(altitude * rad)
        // 地平座標：x 朝北、y 朝西、z 朝天頂（Astronomy Engine 的 HOR）。
        data.set([-dir.south / level * cos, dir.west / level * cos, Math.sin(altitude * rad)], offset + 2)
        // 視野邊緣（130°）附近淡出。
        data[offset + 5] = hit ? 1 - Math.min(1, Math.max(0, (Math.hypot(u, q) - .96) / .04)) : 0
      }
      previousRow = row
    }
    const order: number[] = []
    for (let j = 0; j + 1 < rows; j++) {
      for (let i = 0; i + 1 < columns; i++) {
        const a = j * columns + i, b = a + 1, c = a + columns, d = c + 1
        order.push(a, c, b, b, c, d)
      }
    }
    elementCount = order.length
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW)
    dirty = true
  }

  return {
    /** 時刻、觀測點或畫面尺寸改變時呼叫。 */
    place(view: View, site: Observer, date: Date) {
      mesh(view, site)
      const r = CombineRotation(Rotation_HOR_EQJ(date, site), Rotation_EQJ_GAL()).rot
      // GLSL 的 mat3 以行為單位：第 j 行是 r[j]，與 Astronomy Engine 的 RotateVector 相同。
      const next = new Float32Array([...r[0], ...r[1], ...r[2]])
      if (next.some((v, i) => v !== matrix[i])) {
        matrix = next
        dirty = true
      }
    },
    cover(draw: typeof overlay) {
      overlay = draw
      dirty = true
    },
    /** 銀河貼圖換成正式的圖之後呼叫，下一次 render 重畫緩衝。 */
    refresh() {
      dirty = true
    },
    /** 只在有變動時重畫銀河緩衝，回傳給首頁著色器取樣的貼圖。 */
    render(width: number, height: number, pixelWidth: number, pixelHeight: number) {
      if (pixelWidth !== size.w || pixelHeight !== size.h) {
        size = { w: pixelWidth, h: pixelHeight }
        gl.activeTexture(gl.TEXTURE8)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size.w, size.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        dirty = true
      }
      if (dirty && elementCount) {
        dirty = false
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.viewport(0, 0, size.w, size.h)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(program)
        gl.uniform3f(uniform('frame'), width, height, bleed)
        gl.uniformMatrix3fv(uniform('toGalactic'), false, matrix)
        gl.bindVertexArray(array)
        gl.drawElements(gl.TRIANGLES, elementCount, gl.UNSIGNED_SHORT, 0)
        overlay?.(width, height)
        gl.bindVertexArray(null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      }
      return texture
    },
  }
}
