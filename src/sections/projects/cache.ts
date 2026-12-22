import type { SiteContent } from '../../data/content'
import { fill, plural, readText } from '../text'
import { demo } from './autoplay'
import { buttonsIn, element, motion, pressed } from './dom'

// 固定兩組模擬請求，依外掛 core.ts 的預設倒數與 15 秒緩衝推估。
// 範例的前一筆為高命中，下筆完全未命中時符合外掛預設的失效條件。
const initialLifetime = 300
const margin = 15
const presets: [number, boolean][] = [
  [180, true],
  [360, true],
  [360, false],
]
/** 建置時寫進展示 data-text 的文字（Exhibit.tsx），即該語言的 `exhibits.cacheResult`。 */
export type CacheText = SiteContent['exhibits']['cacheResult']
type Phase = keyof CacheText['labels']

/** 離開的時間，例如 3 分鐘、2 分 05 秒。 */
function duration(text: CacheText, seconds: number) {
  const minutes = Math.floor(seconds / 60),
    rest = seconds % 60
  return fill(rest === 0 ? text.duration.whole : text.duration.mixed, {
    minutes,
    seconds: rest,
    ss: String(rest).padStart(2, '0'),
  })
}

/** 給輔助技術讀的離開時間，單位完整拼寫，例如 2 minutes 5 seconds。 */
function spokenDuration(text: CacheText, seconds: number) {
  const { whole, mixed, seconds: secondForms } = text.spokenDuration
  const minutes = Math.floor(seconds / 60),
    rest = seconds % 60
  if (rest === 0) return fill(plural(whole, minutes), { minutes })
  return fill(plural(mixed, minutes), {
    minutes,
    rest: fill(plural(secondForms, rest), { seconds: rest, ss: String(rest).padStart(2, '0') }),
  })
}

function format(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
export function trace(seconds: number, hit: boolean) {
  const left = Math.max(0, initialLifetime - seconds)
  const portion = left / initialLifetime
  const phase: Phase =
    left === 0 ? 'expired' : portion <= 0.1 ? 'alert' : portion <= 0.2 ? 'warn' : 'fresh'
  return {
    seconds,
    phase,
    portion,
    time: format(left),
    stop: format(seconds),
    hadBreak: !hit,
    idle: seconds > initialLifetime,
    ttl: hit && seconds > initialLifetime + margin ? '1h' : '5m',
    read: hit ? 50000 : 0,
    written: hit ? 500 : 50000,
  }
}
export function mount(box: HTMLElement) {
  const cacheResult = readText<CacheText>(box)
  const tokens = (count: number) => fill(cacheResult.tokens, { count: count.toLocaleString('en-US') })
  const range = element<HTMLInputElement>(box, 'input')
  const response = element(box, '.cache-response')
  const choices = buttonsIn(box, '.cache-choice button'),
    buttons = buttonsIn(box, '.scenarios button')
  const time = element(box, '.clock-num'),
    note = element(box, '.phase-note'),
    hand = element<SVGCircleElement>(box, '.clock-hand'),
    end = element<SVGCircleElement>(box, '.hand-end'),
    away = element(box, '.away-time')
  let seconds = 180,
    hit = true,
    frame = 0
  const draw = (x: ReturnType<typeof trace>) => {
    box.dataset.phase = x.phase
    time.textContent = x.time
    note.textContent = cacheResult.labels[x.phase]
    hand.setAttribute('stroke-dashoffset', String(1 - x.portion))
    end.setAttribute('transform', 'rotate(' + x.portion * 360 + ')')
    away.textContent = duration(cacheResult, x.seconds)
  }
  function present(animate = false) {
    cancelAnimationFrame(frame)
    frame = 0
    const x = trace(seconds, hit)
    draw(x)
    const line = x.hadBreak
      ? cacheResult.rewrite
      : x.ttl === '1h'
        ? cacheResult.extended
        : cacheResult.hit
    const detail = x.hadBreak
      ? seconds === 360
        ? cacheResult.missAfterSix
        : x.idle
          ? cacheResult.missAfterTimeout
          : cacheResult.miss
      : x.ttl === '1h'
        ? cacheResult.extendedNote
        : seconds >= initialLifetime
          ? cacheResult.boundary
          : cacheResult.hitNote
    element(response, 'strong').textContent = line
    element(response, 'p').textContent = detail
    response.classList.toggle('rewrite', x.hadBreak)
    response.setAttribute('aria-busy', 'false')
    if (animate && !motion.matches)
      response.animate(
        [
          { opacity: 0.35, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 175, easing: 'ease-out' },
      )
  }
  function choose(animate = true) {
    cancelAnimationFrame(frame)
    const x = trace(seconds, hit)
    buttons.forEach((b, i) =>
      b.setAttribute('aria-pressed', String(presets[i][0] === seconds && presets[i][1] === hit)),
    )
    pressed(choices, Number(!hit))
    range.value = String(seconds)
    range.setAttribute('aria-valuetext', spokenDuration(cacheResult, seconds))
    element(box, 'output').textContent = x.stop
    range.style.setProperty('--filled', seconds / 3.6 + '%')
    element(box, '.life').textContent = x.ttl === '1h' ? cacheResult.hour : cacheResult.defaultTtl
    element(box, '.reads').textContent = tokens(x.read)
    element(box, '.writes').textContent = tokens(x.written)
    if (!animate || motion.matches || document.hidden) {
      present()
      return
    }
    response.setAttribute('aria-busy', 'true')
    response.classList.remove('rewrite')
    element(response, 'strong').textContent = cacheResult.running
    element(response, 'p').textContent = cacheResult.intro
    const begin = performance.now()
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - begin) / 1200))
      if (t >= 1) {
        present(true)
        return
      }
      draw(trace(Math.floor(t * seconds), hit))
      frame = requestAnimationFrame(tick)
    }
    tick(begin)
  }
  const scenario = (i: number) => {
    ;[seconds, hit] = presets[i]
    choose()
  }
  buttons.forEach((b, i) => (b.onclick = () => scenario(i)))
  // 在畫面內依序示範三種情境，最後回到離開 3 分鐘。
  const round = demo(box, presets.length, scenario, 4200, [response])
  element(box, '.again').onclick = () => choose()
  choices.forEach(
    (b, i) =>
      (b.onclick = () => {
        hit = i === 0
        choose(false)
      }),
  )
  range.oninput = () => {
    seconds = +range.value
    choose(false)
  }
  element(box, '.tune').ontoggle = () => {
    if (frame) present()
  }
  motion.addEventListener('change', () => {
    if (frame && motion.matches) present()
  })
  document.addEventListener('visibilitychange', () => {
    if (frame && document.hidden) present()
  })
  choose(false)
  box.dataset.state = 'live'
  return {
    open() {
      // 每次進入畫面都快轉一次目前情境的倒數。
      choose()
      round.resume()
    },
    close() {
      round.pause()
      if (frame) present()
    },
  }
}
