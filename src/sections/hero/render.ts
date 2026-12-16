import type { Observer } from 'astronomy-engine'
import { rad, taichung } from './sky'
import type { Scene, View } from './sky'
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

export async function createSurface(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!context) throw new Error('WebGL 2')
  const gl = context
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? '')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? '')
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const maps = { albedo, terrain, worldmap, nightmap, clouds, stars, sunmap }
  await Promise.all(Object.entries(maps).map(async ([name, url], i) => {
    const img = new Image()
    img.src = url
    await img.decode()
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform1i(uniform(name), i)
  }))
  if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture')
  const ground = uniform('ground')
  const bleed = 230
  function draw(view: View, seconds: number) {
    gl.uniform4f(ground, view.radius, view.base + view.radius, bleed, seconds)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function update(view: View, earth: ReturnType<typeof globe>, sky: Scene, date: Date) {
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
    gl.uniform1f(uniform('spin'), elapsed / 86164090 % 1)
    gl.uniform2f(uniform('solarGlow'), sky.scale, Number(sun.visible || (!sun.above && Math.abs(sun.az - 180) <= 130)))
    gl.uniform4f(uniform('rot'), lib.elon * rad, lib.elat * rad, sky.roll, phase)
    gl.uniform3f(uniform('sunlight'), planar * Math.cos(light), planar * Math.sin(light), depth)
    gl.uniform4f(uniform('sol'), sun.x, sun.y, sun.alt, sun.radius)
    gl.uniform4f(uniform('luna'), moon.x, moon.y, moon.alt, moon.radius)
  }
  return { update, draw }
}
