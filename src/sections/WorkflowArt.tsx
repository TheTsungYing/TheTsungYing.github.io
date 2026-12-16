import type { CSSProperties } from 'react'
import type { WorkflowStep } from '../data'

/*
 * 流程圖的圖形一律是單色細線：以 currentColor 上色，線寬與線端由 workflow.css 的 `.wf-line` 統一設定。
 * 執行者以外框形狀區分：我是圓形，AI agent 是圓角方形；停點另加暫停記號。
 */

// 退回線的箭頭只定義一次，供各條退回路線引用。
export function WorkflowPaint() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        <marker id="wf-back" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14"
          refX="10" refY="7" orient="auto">
          <path d="M4 2.5 10 7l-6 4.5" fill="none" stroke="var(--color-fg)"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>
    </svg>
  )
}

/** 圖例、說明與文字版共用的執行者記號。`gate` 為真時改畫停點記號。 */
export function WorkflowMark({ actor, gate }: Pick<WorkflowStep, 'actor' | 'gate'>) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20"
      className={`wf-line size-5 shrink-0 ${actor === 'human' ? 'text-accent' : 'text-agent'}`}>
      {actor === 'agent' ? <rect x="3.5" y="3.5" width="13" height="13" rx="3.5" /> : <circle cx="10" cy="10" r="7" />}
      {gate && <path d="M8 7v6m4-6v6" />}
    </svg>
  )
}

// 路徑各自正規化，描線時間不受筆畫長短影響。
function Strokes({ paths, interval, delay = 0, className }: {
  paths: string[]; interval: number; delay?: number; className: string
}) {
  return paths.map((d, index) => (
    <path key={d} d={d} pathLength="1" className={className}
      style={{ '--offset': `${delay + index * interval}ms` } as CSSProperties} />
  ))
}

// 每個步驟的圖案都畫在 64×64 外框內約 18 到 50 的範圍。
function Glyph({ id }: { id: string }) {
  switch (id) {
    case 'direction':
      return (
        <>
          <path className="flow-rays" d="M32 11.5v2.5M20.5 16l1.8 1.8M43.5 16l-1.8 1.8M16 27.5h2.5m27 0H48" />
          <path d="M28 41c0-3.5-6.5-5.5-6.5-12.5a10.5 10.5 0 0 1 21 0c0 7-6.5 9-6.5 12.5Z" />
          <path d="M28 45.5h8m-6.5 4h5" />
        </>
      )
    case 'interview':
      return (
        <>
          <path d="M21 20h22a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H32l-7 6v-6h-4a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4Z" />
          <Strokes className="flow-dot" paths={['M25 30h2', 'M31 30h2', 'M37 30h2']} delay={25} interval={140} />
        </>
      )
    case 'draft-spec':
      return (
        <>
          <path d="M23 16h13l8 8v24H23Z" />
          <path d="M36 16v8h8" />
          <Strokes className="flow-write" paths={['M28 30h11', 'M28 35.5h11', 'M28 41h6']} interval={185} />
        </>
      )
    case 'confirm-spec':
      return (
        <>
          <circle cx="32" cy="28" r="11" />
          <path className="flow-check" pathLength="1" d="m27 28 3.5 3.5 7-7.5" />
          <path d="M26.5 37 23 48l5-2 3 4 1-11 1 11 3-4 5 2-3.5-11" />
        </>
      )
    case 'implement':
      return (
        <>
          <rect x="18" y="19" width="28" height="26" rx="3.5" />
          <path d="M18 25h28" />
          <Strokes className="flow-code" paths={['m27 31-3.5 3.5L27 38', 'm33.5 30-3 9', 'm37 31 3.5 3.5L37 38']} delay={30} interval={135} />
        </>
      )
    case 'verify':
      return (
        <>
          <rect x="21" y="18" width="22" height="29" rx="3" />
          <rect x="27" y="15" width="10" height="5" rx="1.5" />
          <Strokes className="flow-write" paths={['m25 28.5 2 2 3.5-3.5', 'm25 37.5 2 2 3.5-3.5']} delay={45} interval={285} />
          <path d="M33.5 29h5.5m-5.5 9h5.5" />
        </>
      )
    case 'review':
      return (
        <g className="flow-lens">
          <circle cx="29" cy="29" r="9.5" />
          <path d="m35.8 35.8 9.2 9.2M24.5 27h9m-9 4.5h6" />
        </g>
      )
    case 'approve':
      return (
        <>
          <path d="m20 25 12-6 12 6v14l-12 6-12-6Z" />
          <path d="m20 25 12 6 12-6M32 31v14" />
          <path className="flow-check" pathLength="1" d="m23.5 35.5 2.5 2.5 3.5-4" />
        </>
      )
    case 'release':
      return (
        <>
          <path d="M32 14c6 5 8.5 12 7 23H25c-1.5-11 1-18 7-23Z" />
          <circle cx="32" cy="26" r="3" />
          <path d="M25.5 31.5 20.5 37v5l5-3.5m13-7 5 5.5v5l-5-3.5" />
          <path className="flow-flame" d="M29.5 40.5c0 3.5 2.5 5.5 2.5 8 0-2.5 2.5-4.5 2.5-8" />
        </>
      )
    default:
      return null
  }
}

/** 步驟節點：外框標示執行者，`optional` 的外框改為虛線，內部是該步驟的圖案。 */
export function StepArt({ id, actor, optional }: Pick<WorkflowStep, 'id' | 'actor' | 'optional'>) {
  const frame = optional ? 'wf-node wf-dashed' : 'wf-node'
  return (
    <svg className="flow-art wf-line" viewBox="0 0 64 64" aria-hidden="true">
      {actor === 'agent'
        ? <rect className={frame} x="6.5" y="6.5" width="51" height="51" rx="12" />
        : <circle className={frame} cx="32" cy="32" r="26.5" />}
      <Glyph id={id} />
    </svg>
  )
}
