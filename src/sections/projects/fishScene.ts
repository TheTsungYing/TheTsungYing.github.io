// BettaByte 的載入邊界。網站只取用模擬與渲染，不初始化原專案的應用程式。
interface Vec {
  x: number
  y: number
  z: number
}
interface Projection extends Vec {
  clone(): Projection
  copy(p: Projection): Projection
  project(c: Camera): Projection
}
interface Camera {
  view?: { enabled: boolean }
  clearViewOffset(): void
  setViewOffset(w: number, h: number, x: number, y: number, cw: number, ch: number): void
}
interface World {
  bounds: { halfDepth: number }
  decor: { surfaceY: number }
  tuning: { bodyLength: number }
  timeSec: number
  tick: number
  food: { count: number }
  fish: {
    behavior: { name: string }
    perception: { sense: string; food: number; tapped: boolean }
    body: { position: Vec }
  }
}
type ProjectToGlass = (x: number, y: number, bounds: World['bounds'], out: Vec) => Vec
interface Engine {
  createRenderer(
    canvas: HTMLCanvasElement,
    fish: unknown,
    decor: unknown,
    options: { portfolioFrame: (camera: Camera, fishPosition: Projection, t: number) => void },
  ): {
    render(w: World, alpha: number, t: number): void
    pointerToGlass: ProjectToGlass
    clickToGlass: ProjectToGlass
    dispose(): void
    resize(): void
  }
  loadFishModel(path: string): Promise<unknown>
  loadDecorModel(path: string): Promise<unknown>
  vec3(): Vec
  createWorld(seed: number): World
  stepWorld(
    w: World,
    dt: number,
    input: { pointer: Vec | null; pointerTravel: number; clicks?: Vec[]; feedPresses?: number },
  ): void
}
export interface TankStatus {
  behavior: string
  sense: string
  food: boolean
  pellets: number
  tap: boolean
  tick: number
}
export type Tank = Awaited<ReturnType<typeof createTank>>
export type Action = 'tap' | 'feed' | 'reset'

export async function createTank(canvas: HTMLCanvasElement, report: (status: TankStatus) => void) {
  const url = '/demos/bettabyte/engine.min.js'
  const { createWorld, createRenderer, loadFishModel, loadDecorModel, vec3, stepWorld } =
    (await import(/* @vite-ignore */ url)) as Engine
  const [fish, decor] = await Promise.all([
    loadFishModel('/demos/bettabyte/tank-betta.glb'),
    loadDecorModel('/demos/bettabyte/tank-decor.glb'),
  ])
  let follow = false,
    magnify = 1,
    focusX = 0.5,
    focusY = 0.5,
    prevTime: number | null = null,
    pt: Projection | undefined
  function portfolioFrame(camera: Camera, fishPosition: Projection, t: number) {
    if (camera.view?.enabled) camera.clearViewOffset()
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1
    const zoom = follow ? (width < 490 ? 2.6 : 2.05) : 1
    const dt = prevTime === null ? Infinity : Math.max(0, t - prevTime)
    prevTime = t
    magnify += (zoom - magnify) * (1 - Math.exp(-dt * 9))
    if (Math.abs(magnify - zoom) < 0.001) magnify = zoom
    if (magnify === 1) return
    if (!pt) pt = fishPosition.clone()
    pt.copy(fishPosition).project(camera)
    const crop = 1 / magnify
    function chase(current: number, goal: number) {
      const drift = (current - goal) * Math.exp(-dt * 5)
      return Math.max(
        crop * 0.5,
        Math.min(1 - crop * 0.5, goal + Math.max(-crop * 0.13, Math.min(crop * 0.13, drift))),
      )
    }
    focusX = chase(focusX, 0.5 + 0.5 * pt.x)
    focusY = chase(focusY, 0.5 - 0.5 * pt.y + 0.04 * crop)
    camera.setViewOffset(
      width,
      height,
      (focusX - crop * 0.5) * width,
      (focusY - crop * 0.5) * height,
      width * crop,
      height * crop,
    )
  }
  const renderer = createRenderer(canvas, fish, decor, { portfolioFrame })
  const still = { pointer: null, pointerTravel: 0 }
  const tick = 0.1
  const fresh = () => {
    const world = createWorld(76)
    for (let k = 0; k < 22; k++) stepWorld(world, tick, still)
    return world
  }
  let world = fresh(),
    point: Vec | null = null,
    travel = 0,
    clicks: Vec[] = [],
    feed = 0,
    lastTime: number | null = null,
    phase = 0,
    playing = false,
    raf = 0,
    lastDraw = 0
  function status() {
    const f = world.fish,
      p = f.perception
    report({
      behavior: f.behavior.name,
      sense: p.sense,
      food: p.food >= 0,
      pellets: world.food.count,
      tap: p.tapped,
      tick: world.tick,
    })
  }
  function draw() {
    renderer.render(world, phase / tick, world.timeSec + phase - tick)
  }
  function advance(now: number) {
    if (!playing) return
    raf = requestAnimationFrame(advance)
    if (now - lastDraw < 32 && lastTime !== null) return
    lastDraw = now
    phase += lastTime == null ? 0 : Math.min(0.34, Math.max(0, (now - lastTime) / 1000))
    lastTime = now
    while (phase >= tick) {
      stepWorld(world, tick, { pointer: point, pointerTravel: travel, clicks, feedPresses: feed })
      travel = 0
      feed = 0
      clicks.length = 0
      phase -= tick
      status()
    }
    draw()
  }
  function clear() {
    point = null
    travel = 0
  }
  function run(on: boolean) {
    if (playing === on) return
    playing = on
    cancelAnimationFrame(raf)
    lastTime = null
    if (on) raf = requestAnimationFrame(advance)
    else clear()
  }
  const addClick = (pos: Vec) => {
    if (clicks.length < 4) clicks.push(pos)
  }
  const unit = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect()
    return [(2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height]
  }
  function cursor(e: PointerEvent) {
    if (!playing || e.pointerType === 'touch') return
    const [x, y] = unit(e)
    const next = renderer.pointerToGlass(x, y, world.bounds, vec3())
    if (point) travel += Math.hypot(next.x - point.x, next.y - point.y)
    point = next
  }
  function press(e: MouseEvent) {
    const [x, y] = unit(e)
    const pos = renderer.clickToGlass(x, y, world.bounds, vec3())
    addClick(pos)
    return pos.y >= world.decor.surfaceY - 0.15 * world.tuning.bodyLength ? 'feed' : 'tap'
  }
  function action(name: Action) {
    if (name === 'feed') feed = 1
    if (name === 'tap') {
      const pos = world.fish.body.position
      addClick({
        x: pos.x,
        y: Math.min(pos.y, world.decor.surfaceY - 0.1),
        z: world.bounds.halfDepth,
      })
    }
    if (name === 'reset') {
      clear()
      phase = 0
      lastTime = null
      clicks = []
      feed = 0
      prevTime = null
      world = fresh()
      status()
      draw()
    }
  }
  function resize() {
    if (canvas.clientWidth < 2) return
    renderer.resize()
    draw()
  }
  status()
  if (canvas.clientWidth > 1) draw()
  function zoom(yes: boolean, instant: boolean) {
    follow = yes
    if (!playing || instant) {
      prevTime = null
      draw()
    }
  }
  return {
    cursor,
    clear,
    run,
    resize,
    press,
    action,
    zoom,
    dispose() {
      run(false)
      renderer.dispose()
    },
  }
}
