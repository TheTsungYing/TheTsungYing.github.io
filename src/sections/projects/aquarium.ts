import type { SiteContent } from '../../data/content'
import { readText } from '../text'
import { buttonsIn, element, motion, pressed } from './dom'
import type { Action, Tank, TankStatus } from './fishScene'
const reloadGlyph = `<svg viewBox="0 0 20 20" width="17" height="17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none" aria-hidden="true"><path d="M3 9a7 7 0 1 1 1.7 5.5M3 4v5h5"/></svg>`
const icon = (path: string) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
  path +
  '</svg>'
const play = icon('<path fill="currentColor" d="M6 4l13 8-13 8Z"/>'),
  pause = icon('<path stroke-width="3" d="M8 5v14m8-14v14"/>')
type Exhibits = SiteContent['exhibits']

/**
 * 建置時寫進展示 data-text 的文字（Exhibit.tsx）：魚的行為名稱、水族箱的狀態文字，
 * 以及白天、黃昏、夜晚三張原始截圖的替代文字（順序與切換按鈕相同）。
 */
export interface AquariumText {
  readonly fishBehavior: Exhibits['fishBehavior']
  readonly tankState: Omit<Exhibits['tankState'], 'alt'>
  readonly sceneAlts: readonly string[]
}

export function mount(box: HTMLElement) {
  const { fishBehavior, tankState, sceneAlts } = readText<AquariumText>(box)
  const stage = element(box, '.tank-stage'),
    poster = element<HTMLImageElement>(box, '.tank-poster'),
    go = element<HTMLButtonElement>(box, '.tank-run'),
    feed = element<HTMLButtonElement>(box, '.give'),
    tapBtn = element<HTMLButtonElement>(box, '.tap'),
    reset = element<HTMLButtonElement>(box, '.start-over')
  const now = element(box, '.fish-now'),
    sense = element(box, '.fish-sense'),
    feedback = element(box, '.fish-feedback')

  const video = element<HTMLVideoElement>(box, '.swim'),
    movie = element<HTMLButtonElement>(box, '.movie-toggle'),
    enter = element<HTMLButtonElement>(box, '.enter-tank'),
    film = element(box, '.film-label')
  const intro = element(box, '.intro-tank'),
    tools = element(box, '.live-tank'),
    tip = element(box, '.tank-note'),
    ret = element<HTMLButtonElement>(box, '.return-video')
  const thumbs = element(box, '.scene-picker')
  const scenes = buttonsIn(thumbs, 'button')
  const cover = '/images/projects/tank-cover.webp'
  const coverAlt = poster.alt
  let opened = false,
    near = false,
    manual = false,
    live: Tank | null = null,
    busy = false,
    shown = false,
    noticeTimer: number | undefined,
    playState = '',
    cv: HTMLCanvasElement | null = null
  let hold =
      motion.matches ||
      !!(navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData,
    ended = false,
    hasMovie = true,
    releaseTimer: number | undefined,
    gen = 0,
    showPhoto = false
  const enterLabel = Array.from(enter.childNodes)
  const initialTip = tip.textContent
  const timeout = 10000
  video.muted = true
  const zoom = element<HTMLButtonElement>(box, '.tank-focus')
  let closeup = false
  const setLens = (on: boolean, immediate = false) => {
    closeup = on
    zoom.hidden = false
    zoom.innerHTML =
      icon(
        '<circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6M7 10h6' +
          (on ? '' : 'M10 7v6') +
          '"/>',
      ) + (on ? tankState.panorama : tankState.closeup)
    live?.zoom(on, immediate || motion.matches)
  }
  zoom.onclick = () => setLens(!closeup)
  function state(row: TankStatus) {
    const s = row.tap
      ? tankState.tapped
      : row.food
        ? tankState.food
        : row.sense === 'seen'
          ? tankState.seen
          : row.sense === 'felt'
            ? tankState.felt
            : tankState.nothing
    if (box.dataset.action !== row.behavior)
      now.textContent = fishBehavior[row.behavior] || tankState.observing
    if (sense.textContent !== s) sense.textContent = s
    box.dataset.action = row.behavior
    box.dataset.pellets = String(row.pellets)
    box.dataset.tick = String(row.tick)
    feed.disabled = row.pellets >= 15
  }
  function say(word: string) {
    clearTimeout(noticeTimer)
    feedback.textContent = word
    noticeTimer = window.setTimeout(() => (feedback.textContent = ''), 2400)
  }
  function movieText() {
    if (showPhoto) {
      movie.textContent = ret.textContent
      return
    }
    const label = ended ? tankState.replay : hold || video.paused ? tankState.play : tankState.pause
    movie.innerHTML = (ended ? reloadGlyph : label === tankState.play ? play : pause) + label
  }
  const visible = () => opened && near && !document.hidden
  function movieSync() {
    const filmView = !live && !showPhoto && hasMovie
    video.hidden = !filmView
    film.hidden = !filmView
    movie.hidden = !!live || !hasMovie
    poster.hidden = !!live || (filmView && video.readyState >= 2)
    if (filmView && visible() && !hold && !ended) {
      if (!video.getAttribute('src')) video.src = '/demos/bettabyte/tank-swim.mp4'
      if (video.paused)
        video.play().catch((e) => {
          if (e.name === 'NotAllowedError') {
            hold = true
            movieText()
          }
        })
    } else if (!video.paused) video.pause()
    movieText()
  }
  // 封面或短片的第一個畫面出現後才移除舞台上的縮圖，避免中間出現空白。
  const ready = () => (box.dataset.state = 'live')
  poster.addEventListener('load', ready)
  video.onloadeddata = () => {
    ready()
    if (!live && !showPhoto && hasMovie) poster.hidden = true
  }
  video.onplaying = movieText
  video.onpause = movieText
  video.onended = () => {
    ended = true
    movieText()
  }
  video.onerror = () => {
    hasMovie = false
    movieSync()
  }
  movie.onclick = () => {
    if (showPhoto) {
      restoreCover()
      movieSync()
      return
    }
    if (ended) {
      video.currentTime = 0
      ended = false
      hold = false
    } else hold = !video.paused && !hold
    movieSync()
  }
  function sync() {
    const active = visible()
    const running = !!live && active && !manual
    if (live) {
      if (active && !shown) {
        live.resize()
        shown = true
      }
      live.run(running)
      const label = manual ? tankState.resume : tankState.stop
      if (playState !== label) {
        playState = label
        go.innerHTML = (manual ? play : pause) + label
      }
    }
    box.dataset.running = String(running)
    box.dataset.mode = live ? 'live' : busy ? 'loading' : !thumbs.hidden ? 'fallback' : 'preview'
    intro.hidden = !!live
    tools.hidden = !live
    go.hidden = !live
    zoom.hidden = !live
    movieSync()
  }
  function destroy() {
    clearTimeout(releaseTimer)
    clearTimeout(noticeTimer)
    ++gen
    busy = false
    const old = live,
      surface = cv
    live = null
    cv = null
    shown = false
    playState = ''
    if (surface) {
      surface.removeEventListener('webglcontextlost', onLoss)
      surface.onpointermove = surface.onpointerleave = surface.onclick = null
      surface.remove()
    }
    if (old) old.dispose()
    if (surface) {
      const gl = surface.getContext('webgl2')
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
      surface.width = surface.height = 1
    }
    manual = false
    enter.removeAttribute('aria-disabled')
    enter.removeAttribute('aria-busy')
    enter.replaceChildren(...enterLabel.map((node) => node.cloneNode(true)))
    tip.textContent = initialTip
    feedback.textContent = ''
    delete box.dataset.action
    delete box.dataset.pellets
    delete box.dataset.tick
    sync()
  }
  function onLoss(e: Event) {
    if (cv === e.target) fail(true)
  }
  function fail(unsupported: boolean) {
    if (!busy && !live) return
    destroy()
    tip.textContent = unsupported ? tankState.unsupported : tankState.failed
    enter.hidden = unsupported
    thumbs.hidden = false
    if (!hasMovie) element(thumbs, 'button').click()
    sync()
  }
  function restoreCover() {
    showPhoto = false
    poster.src = cover
    poster.alt = coverAlt
    pressed(scenes, -1)
  }
  scenes.forEach(
    (b, i) =>
      (b.onclick = () => {
        showPhoto = true
        poster.src = '/images/projects/tank-' + ['day', 'dusk', 'night'][i] + '.jpg'
        poster.alt = sceneAlts[i]
        pressed(scenes, i)
        sync()
      }),
  )
  async function boot() {
    if (!opened || busy || live) return
    busy = true
    const id = ++gen
    enter.setAttribute('aria-busy', 'true')
    enter.setAttribute('aria-disabled', 'true')
    enter.textContent = tankState.preparing
    tip.textContent = tankState.loading
    sync()
    const canvas = document.createElement('canvas')
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', tankState.liveAlt)
    canvas.style.visibility = 'hidden'
    stage.prepend(canvas)
    cv = canvas
    try {
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        powerPreference: 'low-power',
      })
      if (!gl) {
        fail(true)
        return
      }
      canvas.addEventListener('webglcontextlost', onLoss)
      const mod = await import('./fishScene')
      if (id !== gen) return
      if (!opened) {
        destroy()
        return
      }
      const result = await mod.createTank(canvas, (row) => {
        if (id === gen) state(row)
      })
      if (id !== gen) {
        result.dispose()
        return
      }
      live = result
      busy = false
      manual = false
      if (!opened) {
        destroy()
        return
      }
      canvas.onpointermove = (e) => live?.cursor(e)
      canvas.onpointerleave = () => live?.clear()
      canvas.onclick = (e) => {
        if (!live) return
        const action = live.press(e)
        manual = false
        sync()
        say(action === 'feed' ? (feed.disabled ? tankState.full : tankState.fed) : tankState.tap)
      }
      canvas.style.visibility = 'visible'
      setLens(matchMedia('(max-width: 540px)').matches && !motion.matches, true)
      enter.removeAttribute('aria-busy')
      thumbs.hidden = true
      if (showPhoto) restoreCover()
      const moveFocus = document.activeElement === enter && visible()
      sync()
      if (moveFocus) feed.focus({ preventScroll: true })
    } catch (e) {
      if (id === gen) {
        console.warn('水族箱改用預覽', e)
        fail(false)
      }
    } finally {
      if (id === gen || !busy) enter.removeAttribute('aria-disabled')
    }
  }
  const obs = new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting
      sync()
    },
    { threshold: 0 },
  )
  obs.observe(stage)
  new ResizeObserver(() => {
    if (live && opened && near) live.resize()
  }).observe(stage)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', () => {
    if (motion.matches) {
      manual = true
      hold = true
      sync()
    }
  })
  enter.onclick = boot
  ret.onclick = () => {
    destroy()
    enter.focus({ preventScroll: true })
  }
  go.onclick = () => {
    manual = !manual
    sync()
  }
  function act(action: Action) {
    if (!live) return
    live.action(action)
    if (action !== 'reset') manual = false
    sync()
    say(action === 'feed' ? tankState.fed : action === 'tap' ? tankState.tap : tankState.reset)
  }
  feed.onclick = () => act('feed')
  tapBtn.onclick = () => act('tap')
  reset.onclick = () => act('reset')
  return {
    open() {
      clearTimeout(releaseTimer)
      opened = true
      if (!poster.getAttribute('src')) restoreCover()
      if (!live && ended) {
        video.currentTime = 0
        ended = false
      }
      sync()
    },
    close() {
      opened = false
      shown = false
      live?.clear()
      sync()
      if (live || busy) {
        clearTimeout(releaseTimer)
        releaseTimer = window.setTimeout(() => {
          if (!opened) destroy()
        }, timeout)
      }
    },
  }
}
