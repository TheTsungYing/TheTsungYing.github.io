import { motion } from './dom'

/**
 * 展示在畫面內時，依序示範幾個狀態一輪，最後回到第一個狀態並停住。
 *
 * - 離開畫面時暫停，回到畫面時從暫停處接續。
 * - 訪客在展示內點選、按鍵、輸入、移入焦點或拖曳就永久停止，之後完全由訪客操作。
 *   手指在展示上滑動通常是在捲動頁面，不算操作；展示自己判斷出觸控拖曳時呼叫 stop()。
 * - 偏好減少動態效果時不示範。
 * - 示範期間把即時播報區設為 off，避免螢幕閱讀器連續朗讀自動切換的結果；停止後恢復。
 */
export function demo(
  box: HTMLElement,
  steps: number,
  show: (step: number) => void,
  dwell: number,
  live: readonly Element[] = [],
) {
  let step = 0,
    timer = 0,
    running = false,
    done = motion.matches || steps < 2
  const quiet = (on: boolean) =>
    live.forEach((region) => region.setAttribute('aria-live', on ? 'off' : 'polite'))

  function finish() {
    window.clearTimeout(timer)
    running = false
    if (done) return
    done = true
    quiet(false)
  }
  function next() {
    step = (step + 1) % steps
    show(step)
    if (step === 0) finish()
    else timer = window.setTimeout(next, dwell)
  }
  for (const type of ['click', 'keydown', 'focusin', 'input'] as const)
    box.addEventListener(type, finish, { capture: true })
  box.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch') finish()
    },
    { capture: true },
  )
  motion.addEventListener('change', () => {
    if (motion.matches) finish()
  })

  return {
    /** 示範是否已經結束；結束後由訪客的操作決定畫面。 */
    get done() {
      return done
    },
    /** 訪客開始操作，永久停止示範。 */
    stop: finish,
    resume() {
      if (done || running) return
      running = true
      quiet(true)
      timer = window.setTimeout(next, dwell)
    },
    pause() {
      window.clearTimeout(timer)
      running = false
    },
  }
}
