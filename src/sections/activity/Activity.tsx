import type { CSSProperties } from 'react'
import type { SiteContent } from '../../data/content'
import type { ContributionCalendar } from './calendar'
import type { GhostText } from './ghost'
import { CELL, PITCH, columnCount, dayAt, encodeCalendar, totalOf } from './calendar'
import './activity.css'

type ActivityCopy = SiteContent['activity']['activityCopy']
type GhostLines = SiteContent['activity']['ghostLines']

/** 月份標示之間至少隔幾欄，避免相鄰的月份文字重疊。 */
const MONTH_GAP = 3

const thousands = new Intl.NumberFormat('en-US')

/** 每一欄第一天所在的月份，換月的欄標上月份；太靠近下一個標示的就略過。 */
function monthLabels(calendar: ContributionCalendar, columns: number, months: ActivityCopy['months']) {
  const labels: { column: number; text: string }[] = []
  let previous = -1
  for (let column = 0; column < columns; column++) {
    const first = Math.max(0, column * 7 - (dayAt(calendar, 0).row))
    const { month } = dayAt(calendar, first)
    if (month !== previous) labels.push({ column, text: months[month - 1] })
    previous = month
  }
  return labels.filter((label, i) => {
    const next = labels[i + 1]
    return next === undefined || next.column - label.column >= MONTH_GAP
  })
}

/**
 * 「開發方式」結尾的 GitHub 貢獻格子：最近 27 週，一欄一週，五個等級。
 *
 * 格子整體是一張圖（role="img"），替代文字說明期間與總次數；個別格子不進無障礙樹。
 * 每天的日期、次數與等級寫在 SVG 的 data 屬性，供瀏覽器端的幽靈（ghost.ts）讀取。
 * 沒有 JS 時是亮好的格子與停在最後一天的幽靈。
 */
export function Activity({
  calendar,
  copy,
  lines,
}: {
  readonly calendar: ContributionCalendar
  readonly copy: ActivityCopy
  /** 幽靈的台詞（`content.activity.ghostLines`），與對話框用到的文字一起寫進 data-text，供 ghost.ts 讀取。 */
  readonly lines: GhostLines
}) {
  const columns = columnCount(calendar)
  const width = columns * PITCH - (PITCH - CELL)
  const height = 7 * PITCH - (PITCH - CELL)
  const days = calendar.counts.map((_, index) => dayAt(calendar, index))
  const first = days[0]
  const last = days[days.length - 1]
  const total = thousands.format(totalOf(calendar))
  const byColumn = Array.from({ length: columns }, (_, column) => days.filter((day) => day.column === column))
  const ghostText: GhostText = { months: copy.months, weekdays: copy.weekdays, day: copy.day, lines }
  const ghostAt = {
    '--cols': columns,
    '--gx': `${((last.column * PITCH + CELL / 2) / width) * 100}%`,
    '--gy': `${((last.row * PITCH) / height) * 100}%`,
  } as CSSProperties

  return (
    <div className="activity" data-text={JSON.stringify(ghostText)}>
      <div className="activity-copy">
        <p className="activity-summary">{copy.summary(total)}</p>
        <p className="activity-note">{copy.note}</p>
      </div>
      <div className="activity-stage" style={ghostAt}>
        <div className="activity-months" aria-hidden="true">
          {monthLabels(calendar, columns, copy.months).map(({ column, text }) => (
            <span key={column} style={{ left: `${((column * PITCH) / width) * 100}%` }}>{text}</span>
          ))}
        </div>
        <div className="activity-plot">
          <svg
            className="activity-grid"
            role="img"
            aria-label={copy.alt(first.iso, last.iso, total)}
            viewBox={`0 0 ${width} ${height}`}
            {...encodeCalendar(calendar)}
          >
            {byColumn.map((list, column) => (
              <g key={column} style={{ '--w': column } as CSSProperties}>
                {list.map((day) => (
                  <rect
                    key={day.index}
                    className={`l${calendar.levels[day.index]}`}
                    x={day.column * PITCH}
                    y={day.row * PITCH}
                    width={CELL}
                    height={CELL}
                    rx="2"
                  />
                ))}
              </g>
            ))}
          </svg>
          <span className="activity-ghost" aria-hidden="true">
            <span className="activity-body">
              <img src="/images/ghost-hello.webp" alt="" width="640" height="669" loading="lazy"
                decoding="async" draggable={false} />
            </span>
          </span>
        </div>
      </div>
      <div className="activity-legend" aria-hidden="true">
        {copy.legendLess}
        {[0, 1, 2, 3, 4].map((level) => <span key={level} className={`l${level}`} />)}
        {copy.legendMore}
      </div>
    </div>
  )
}
