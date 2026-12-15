import vertex from './clip.vert?raw'
import fragment from './clip.frag?raw'

// 頂點交錯儲存位置及法線各三個 int16，加上一個面群編號。
// 檔頭為頂點的位元組數，其後是頂點與 uint16 索引。
export function meshView(canvas: HTMLCanvasElement, data: ArrayBuffer) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  const pipe = gl.createProgram()
  if (!pipe) return null
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gl.createShader(type)
    if (!s) return null
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s) ?? 'shader')
    gl.attachShader(pipe, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(pipe)
  if (!gl.getProgramParameter(pipe, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(pipe) ?? 'link')
  gl.useProgram(pipe)
  const bytes = new DataView(data).getUint32(0, true)
  const vertices = new Uint8Array(data, 4, bytes)
  const index = new Uint16Array(data, 4 + bytes)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW)
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.SHORT, false, 14, i * 6)
  }
  gl.enable(gl.DEPTH_TEST)
  const loc = Object.fromEntries(
    ['right', 'up', 'eye', 'scale', 'selection'].map((k) => [k, gl.getUniformLocation(pipe, k)]),
  )
  return (
    w: number,
    h: number,
    s: number,
    r: number[],
    u: number[],
    e: number[],
    choice: number,
  ) => {
    const ratio = Math.min(devicePixelRatio || 1, 2.5)
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform3fv(loc.right, r)
    gl.uniform3fv(loc.up, u)
    gl.uniform3fv(loc.eye, e)
    gl.uniform2f(loc.scale, (2 * s) / w, (2 * s) / h)
    gl.uniform1f(loc.selection, choice)
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0)
  }
}
