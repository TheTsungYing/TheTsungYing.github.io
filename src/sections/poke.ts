/**
 * 點或戳幽靈時的小反應。純彩蛋：幽靈不是按鈕，不進鍵盤焦點順序、沒有提示文字。
 *
 * - 標記 `data-poke` 的圖片接收 click（滑鼠點擊與觸控輕點都會觸發）。值決定動作：
 *   `hop` 嚇一跳後左右晃兩下；`duck` 往貼齊的角落縮回去再探出來（404 頁貼齊邊緣的幽靈）。
 * - 動作只寫 `scale` 與 `rotate` 兩個獨立屬性，以 Web Animations 播放、不保留結果：
 *   漂浮用的 `translate`（motion.css）與轉身用的 `transform`（pointer.ts）不受影響，播完後回到點之前的狀態。
 * - 連點時從畫面上目前的姿勢重新開始同一段動作，每一段都以原狀收尾，不會累加。
 * - 時間取自 global.css 的 --motion-poke。偏好減少動態效果時沒有反應。
 */

type Pose = 'hop' | 'duck'

const POSES: Record<Pose, readonly Keyframe[]> = {
  // 先被壓扁、再彈高，然後左右晃兩下回正。
  hop: [
    { offset: 0.14, scale: '1.08 0.9', rotate: '0deg', easing: 'cubic-bezier(0.2, 0, 0.4, 1)' },
    { offset: 0.34, scale: '0.94 1.08', rotate: '-5deg', easing: 'ease-in-out' },
    { offset: 0.54, scale: '1.03 0.97', rotate: '3deg', easing: 'ease-in-out' },
    { offset: 0.76, scale: '0.99 1.01', rotate: '-1.5deg', easing: 'ease-in-out' },
    { offset: 1, scale: '1', rotate: '0deg' },
  ],
  // 以貼齊的角落為原點縮小再放大，放大時超出的部分被容器裁掉，邊緣始終貼齊。
  duck: [
    { offset: 0.2, scale: '0.86', rotate: '0deg', easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
    { offset: 0.55, scale: '1.04', rotate: '0deg', easing: 'ease-in-out' },
    { offset: 0.8, scale: '0.99', rotate: '0deg', easing: 'ease-in-out' },
    { offset: 1, scale: '1', rotate: '0deg' },
  ],
}

const isPose = (value: string | undefined): value is Pose => value === 'hop' || value === 'duck'

function duration() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--motion-poke').trim()
  const parsed = Number.parseFloat(raw)
  if (!Number.isFinite(parsed)) return 720
  return raw.endsWith('ms') ? parsed : raw.endsWith('s') ? parsed * 1000 : parsed
}

export function startPoke() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const playing = new Map<HTMLElement, Animation>()

  document.addEventListener('click', (event) => {
    if (reduced.matches) return
    const ghost = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-poke]') : null
    if (!ghost) return
    const pose = ghost.dataset.poke
    if (!isPose(pose)) return
    // 從畫面上目前的姿勢開始，再取消上一段，連點時不會跳一下。
    const style = getComputedStyle(ghost)
    const start: Keyframe = { offset: 0, scale: style.scale, rotate: style.rotate }
    playing.get(ghost)?.cancel()
    const animation = ghost.animate([start, ...POSES[pose]], { duration: duration() })
    playing.set(ghost, animation)
    const done = () => {
      if (playing.get(ghost) === animation) playing.delete(ghost)
    }
    animation.addEventListener('finish', done)
    animation.addEventListener('cancel', done)
  })

  // 播放中改為偏好減少動態效果時立即回到原狀。
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return
    for (const animation of playing.values()) animation.cancel()
    playing.clear()
  })
}
