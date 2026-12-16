import type { CSSProperties } from 'react'
import { site } from '../data'
import type { WorkflowLoop, WorkflowStep } from '../data'
import { StepArt, WorkflowMark, WorkflowPaint } from './WorkflowArt'
import './workflow.css'

const { workflow, workflowLabels: labels, workflowLoops } = site.approach
const batchStart = workflow.findIndex((step) => step.scope === 'batch')
const batchEnd = workflow.findLastIndex((step) => step.scope === 'batch')
const byId = (id: string) => workflow.findIndex((step) => step.id === id)

// 站點和路線共用座標。手機沿著三列來回走。
const wide = {
  width: 1000, height: 244,
  stops: [[48, 130], [153, 85], [274, 105], [392, 144], [504, 122], [600, 91], [692, 96], [795, 132], [940, 91]],
  bends: ['Q94 119', 'Q215 68', 'Q339 144', 'Q449 151', 'Q554 97', 'Q647 80', 'Q741 111', 'Q877 159'],
}
const small = {
  width: 300, height: 348,
  stops: [[43, 44], [131, 25], [230, 44], [257, 167], [149, 167], [43, 167], [43, 283], [149, 283], [257, 283]],
  bends: ['Q85 20', 'Q188 19', 'C312 44 314 166', 'Q201 153', 'Q95 154', 'C-9 167 -9 283', 'Q97 268', 'Q202 268'],
}

function position(index: number) {
  const [x, y] = wide.stops[index]
  const [u, v] = small.stops[index]
  return {
    '--x': `${x / wide.width * 100}%`,
    '--y': `${y / wide.height * 100}%`,
    '--u': `${u / small.width * 100}%`,
    '--v': `${v / small.height * 100}%`,
  }
}

// 主線只往前走一次，停點多留一拍，批次內以併行的線表示可同時進行。
const arrival = workflow.map((_, index) =>
  140 + index * 975 + workflow.slice(0, index).filter((step) => step.gate).length * 645,
)

function actorColor(actor: WorkflowStep['actor']) {
  return actor === 'human' ? 'text-accent' : 'text-agent'
}

// 退回線從圖示邊緣出發，箭頭停在目的地光圈外，短距離也看得見方向。
function returnPath(layout: typeof wide, from: string, to: string) {
  const [sx, sy] = layout.stops[byId(from)]
  const [x, y] = layout.stops[byId(to)]
  if (workflow[byId(to)].scope === 'trunk') {
    return layout === small
      ? `M${sx + 18} ${sy - 14}C${sx + 44} 96 ${x - 32} 95 ${x - 12} ${y - 30}`
      : `M${sx - 7} ${sy - 25}C${sx - 17} 29 ${x + 9} 34 ${x + 6} ${y - 40}`
  }
  if (layout === small) {
    const side = sx < x ? -1 : 1
    return `M${sx} ${sy - 22}C${sx} ${sy - 50} ${x + side * 54} ${y + 76} ${x + side * 32} ${y + 14}`
  }
  return workflow[byId(from)].scope === 'batch'
    ? `M${sx - 12} ${sy - 25}C${sx - 37} 34 ${x + 74} 36 ${x + 28} ${y - 27}`
    : `M${sx - 13} ${sy - 26}C${sx - 80} 15 ${x + 36} 8 ${x + 1} ${y - 40}`
}

function Route({ layout, loop }: { layout: typeof wide; loop?: WorkflowLoop }) {
  const { width, height, stops, bends } = layout
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"
      className={layout === small ? 'flow-route flow-small' : 'flow-route flow-wide'}
      fill="none" stroke="currentColor" strokeLinecap="round">
      {loop ? loop.from.map((id) => {
        const d = returnPath(layout, id, loop.to)
        return (
          <g key={id}>
            <path d={d} strokeWidth="1.5" strokeDasharray="3 5" vectorEffect="non-scaling-stroke"
              markerEnd="url(#wf-back)" />
            <path className="flow-trail" d={d} pathLength="1" strokeWidth="2" />
            <path className="flow-signal" d={d} pathLength="1" strokeWidth="5" />
          </g>
        )
      }) : bends.map((bend, i) => {
        const d = `M${stops[i]}${bend} ${stops[i + 1]}`
        const batch = i >= batchStart && i < batchEnd
        const turn = stops[i][0] === stops[i + 1][0]
        return (batch ? [-4, 4] : [0]).map((offset) => (
          <g key={`${i}-${offset}`} transform={turn ? `translate(${offset} 0)` : `translate(0 ${offset})`}>
            <path d={d} strokeWidth="1.5" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
            <path className={`flow-light ${actorColor(workflow[i + 1].actor)}`} stroke="currentColor"
              d={d} pathLength="1" strokeWidth={batch ? 2 : 2.5}
              style={{ '--arrival': `${arrival[i + 1]}ms` } as CSSProperties} />
          </g>
        ))
      })}
    </svg>
  )
}

function Stage({ step, index }: { step: WorkflowStep; index: number }) {
  const style = {
    ...position(index),
    '--arrival': `${arrival[index]}ms`,
  } as CSSProperties
  return (
    <label className={`flow-option contents ${actorColor(step.actor)}`}>
      <span className="flow-hit flow-target" data-gate={step.gate} data-scope={step.scope}
        data-optional={step.optional} style={style}>
        <input type="radio" name="workflow" defaultChecked={step.id === 'confirm-spec'}
          value={step.id} aria-describedby={`flow-detail-${step.id}`} />
        <span className="flow-icon">
          <StepArt {...step} />
          {step.gate && <span className="flow-badge"><WorkflowMark {...step} /></span>}
        </span>
        <span className="flow-title">
          <span className="sr-only">{labels[step.actor]} </span>
          <span className="flow-name">{step.title}</span>
          {step.optional && <span className="flow-optional">{labels.optional}</span>}
          {step.gate && <span className="sr-only">{labels.gate}</span>}
          {step.id === 'confirm-spec' && (
            <svg className="flow-hint wf-line" aria-hidden="true" viewBox="0 0 32 32">
              <path className="wf-node" d="M12 27 5.5 18.5q-1-3 2-3l4.5 2.5V7a2 2 0 0 1 4 0v6.5q2-2 4 0q2-2 4 0q4-1.5 4 3l-1.5 7.5q-7 4-14.5-.5Z" />
              <path d="M3 8h3m0-6 2 2m12 2 3-2" />
            </svg>
          )}
        </span>
      </span>
      <span className="flow-detail" aria-hidden="true">
        <strong>
          {step.title}
          <small><WorkflowMark actor={step.actor} />{labels[step.actor]}</small>
          {step.gate && <small><WorkflowMark {...step} />{labels.gate}</small>}
        </strong>
        <span id={`flow-detail-${step.id}`}>{step.detail}</span>
      </span>
    </label>
  )
}

export function ReturnMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 20 20" className="wf-line shrink-0" aria-hidden="true">
      <path d="M3 6h10a5 5 0 0 1 0 10H7M7 2 3 6l4 4" />
    </svg>
  )
}

function ReturnRoute({ loop }: { loop: WorkflowLoop }) {
  const target = workflow[byId(loop.to)]
  return (
    <label className="flow-option flow-return contents">
      <span className="flow-return-hit flow-target">
        <input type="radio" name="workflow" value={loop.id} aria-describedby={`flow-detail-${loop.id}`} />
        <span className="flow-return-name">
          <ReturnMark />
          {loop.from.map((id) => <span key={id}>{workflow[byId(id)].title}</span>)}
          <svg width="16" height="12" viewBox="0 0 18 12" className="wf-line" aria-hidden="true">
            <path d="M1 6h15m-5-5 5 5-5 5" />
          </svg>
          <span>{target.title}</span>
        </span>
        <span className="flow-reason" id={`flow-detail-${loop.id}`} aria-hidden="true">{loop.reason}</span>
        <svg className="flow-preview wf-line" viewBox="0 0 28 28" aria-hidden="true">
          <circle cx="14" cy="14" r="12.5" />
          <path className="flow-play" d="M11.5 9.5v9l7-4.5Z" />
          <path className="flow-retry" d="M9 11.5a6 6 0 1 1-.3 4.5M9 7.5v4h4" />
        </svg>
      </span>
      <Route layout={wide} loop={loop} />
      <Route layout={small} loop={loop} />
      <span className="flow-destination" aria-hidden="true" style={position(byId(loop.to)) as CSSProperties} />
      <span className="flow-detail" aria-hidden="true">
        <strong>
          {target.title}
          <small className={actorColor(target.actor)}><WorkflowMark actor={target.actor} />{labels[target.actor]}</small>
        </strong>
        <span>{target.detail}</span>
      </span>
    </label>
  )
}

export function Workflow() {
  return (
    <div className="workflow mt-10 md:mt-12">
      <WorkflowPaint />
      <div className="flow-tools">
        <span><WorkflowMark actor="human" />{labels.human}</span>
        <span><WorkflowMark actor="agent" />{labels.agent}</span>
        <span><WorkflowMark actor="human" gate />{labels.gate}</span>
        <button type="button" id="workflow-replay" aria-label={labels.replay} hidden>
          <svg aria-hidden="true" viewBox="0 0 32 32" className="wf-line">
            <path d="M6 9a12 12 0 1 1-1.8 11M6 3v6h6" />
            <path d="M13.5 12v8l6.5-4Z" />
          </svg>
        </button>
      </div>
      <div className="flow-map" role="radiogroup" aria-labelledby="approach-title">
        <Route layout={wide} />
        <Route layout={small} />
        <span className="flow-batch">{labels.batch}</span>
        {workflow.map((step, index) => <Stage key={step.id} step={step} index={index} />)}
        <img className="flow-ghost" src="/images/ghost-coding.webp" alt="" width="720" height="491" loading="lazy" />
        {workflowLoops.map((loop) => <ReturnRoute key={loop.id} loop={loop} />)}
      </div>
    </div>
  )
}
