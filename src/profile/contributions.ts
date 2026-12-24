/**
 * GitHub 個人頁的貢獻格子動畫：橘色游標先掃過，有貢獻的格子以草稿色出現；幽靈跟在後面飛過，
 * 經過的那一週跳一下、變成正式的等級顏色。由 src/pages/profile/ 的端點輸出，個人頁的 README 以網站的網址引用。
 *
 * GitHub 以 <img> 載入 SVG，並帶 `default-src 'none'; style-src 'unsafe-inline'; sandbox`，因此：
 * - 不用 script、web font、點陣圖與外部資源，動畫是 SVG 內的 CSS animation，只播一次，之後只有幽靈小幅飄動。
 * - 沒有動畫時的樣式就是完成畫面，出場前的狀態只寫在關鍵影格裡；不播動畫的環境與「減少動態」看到的都是完整的格子。
 *   游標不屬於完成畫面，是唯一預設看不見的元素。
 *
 * 每一週是一個群組，由下而上是空格、草稿、等級，後者蓋住前者；動畫的時間由群組的 --w（第幾週）推算。
 * 日曆只有每天的日期、次數與等級，圖上只用到等級。
 */
import type { ContributionCalendar } from '../sections/activity/calendar'
import type { ThemeName } from './pixelArt'
import { columnCount, dayAt } from '../sections/activity/calendar'
import { escapeXml } from '../seo/escape'
import { cellsPath, ghostSize, renderGhost, themes } from './pixelArt'

/** 以下的位置與尺寸單位都是 SVG 的座標。寬度與橫幅（scripts/build-profile-banner.mjs）相同，上下疊放時對齊。 */
const size = { width: 840, height: 180 }
const cell = 12
const pitch = 15
const gridHeight = 7 * pitch - (pitch - cell)
/** 幽靈的一格、它的上緣，以及身體中線距離左緣的格數（左邊幾格是揮手的手臂）。 */
const ghost = { cell: 2, top: 6, center: 15 }
/** 格子的上緣。幽靈的底部（含外框）到格子之間留 8，格子往上跳 6 也碰不到。 */
const gridTop = ghost.top + (ghostSize.height + 1) * ghost.cell + 8

/** 時間（毫秒）：起點是掃到、經過第一週的時刻，step 是每一週的間隔。 */
const sweep = { start: 300, step: 35 }
const flight = { start: 900, step: 70 }
const hopDuration = 280
/** 幽靈從畫面左側之外飛進來，比第一週早幾週的距離出發；每次移動的距離與橫幅的一格相同。 */
const flightLead = 4
const flightStride = 5

/** 取不到資料時的空格：完整的 53 週。 */
const EMPTY_WEEKS = 53

/** 每一週的七天的等級；頭尾不在範圍內的日子是 undefined。 */
function weeksOf(calendar: ContributionCalendar | undefined): (number | undefined)[][] {
  if (!calendar) return Array.from({ length: EMPTY_WEEKS }, () => Array.from({ length: 7 }, () => 0))
  const weeks = Array.from({ length: columnCount(calendar) }, () => Array.from<number | undefined>({ length: 7 }))
  calendar.levels.forEach((level, index) => {
    const { column, row } = dayAt(calendar, index)
    weeks[column][row] = level
  })
  return weeks
}

function renderWeek(days: readonly (number | undefined)[], index: number, left: number) {
  const path = (isFilled: (level: number) => boolean) =>
    cellsPath({ columns: 1, rows: 7, left, top: gridTop, cell, pitch }, (_, row) => {
      const level = days[row]
      return level !== undefined && isFilled(level)
    })
  const levels = [1, 2, 3, 4]
    .filter((level) => days.includes(level))
    .map((level) => `<path class="l${level}" d="${path((value) => value === level)}"/>`)
    .join('')
  const checked = levels && `<path class="draft" d="${path((level) => level > 0)}"/><g class="checked">${levels}</g>`
  return `<g class="week" style="--w:${index}"><path class="l0" d="${path(() => true)}"/>${checked}</g>`
}

/** 輸出整張 SVG。calendar 是 undefined 時格子全部是空格；title 由呼叫端依有沒有資料決定。 */
export function renderContributions(themeName: ThemeName, calendar: ContributionCalendar | undefined, title: string): string {
  const { cursor, ghost: ghostColors, contributions: colors } = themes[themeName]
  const weeks = weeksOf(calendar)
  const gridWidth = weeks.length * pitch - (pitch - cell)
  const gridLeft = Math.floor((size.width - gridWidth) / 2)
  // 幽靈停在最後一週的正上方；週數多、格子靠近右緣時往左讓，整隻留在畫面內。
  const ghostLeft = Math.min(
    gridLeft + (weeks.length - 1) * pitch + cell / 2 - ghost.center * ghost.cell,
    size.width - (ghostSize.width + 1) * ghost.cell,
  )
  const flightWeeks = weeks.length - 1 + flightLead
  const flightDistance = flightWeeks * pitch
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}" role="img" aria-labelledby="title" shape-rendering="crispEdges">
<title id="title">${escapeXml(title)}</title>
<style>
.l0{fill:${colors.empty.color};fill-opacity:${colors.empty.opacity}}
${colors.levels.map((color, i) => `.l${i + 1}{fill:${color}}`).join('')}
.draft{fill:${colors.draft}}
@keyframes show{from{opacity:0}}
@keyframes hop{0%,60%{transform:translateY(-3px)}25%{transform:translateY(-6px)}85%{transform:none}}
@keyframes sweep{from{opacity:1}to{opacity:1;transform:translateX(${weeks.length * pitch}px)}}
@keyframes fly{from{transform:translateX(${-flightDistance}px)}}
@keyframes float{25%,75%{transform:translateY(${-ghost.cell}px)}50%{transform:translateY(${-2 * ghost.cell}px)}}
.draft{animation:show 1ms step-end calc(${sweep.start}ms + var(--w)*${sweep.step}ms) backwards}
.checked{animation:show 1ms step-end calc(${flight.start}ms + var(--w)*${flight.step}ms) backwards}
.week{animation:hop ${hopDuration}ms step-end calc(${flight.start}ms + var(--w)*${flight.step}ms)}
.cursor{animation:sweep ${weeks.length * sweep.step}ms steps(${weeks.length}) ${sweep.start}ms backwards}
.fly{animation:fly ${flightWeeks * flight.step}ms steps(${flightDistance / flightStride}) ${flight.start - flightLead * flight.step}ms backwards}
.ghost{animation:float 3.2s step-end infinite}
@media (prefers-reduced-motion:reduce){.draft,.checked,.week,.cursor,.fly,.ghost{animation:none}}
</style>
${weeks.map((days, index) => renderWeek(days, index, gridLeft + index * pitch)).join('\n')}
<rect class="cursor" opacity="0" fill="${cursor}" x="${gridLeft}" y="${gridTop}" width="${cell}" height="${gridHeight}"/>
<g class="fly"><g class="ghost">
${renderGhost(ghostColors, { left: ghostLeft, top: ghost.top, cell: ghost.cell })}
</g></g>
</svg>
`
}
