import { SectionPath } from '../components/SectionPath'
import { SplitText } from '../components/SplitText'
import type { Site, WorkflowLabels, WorkflowLoop, WorkflowStep } from '../data'
import type { SiteContent } from '../data/content'
import { displayTitle } from '../styles/classes'
import { pixelText } from '../styles/pixelFont'
import { Activity } from './activity/Activity'
import type { ContributionCalendar } from './activity/calendar'
import { ReturnMark, Workflow } from './Workflow'
import { StepArt, WorkflowMark } from './WorkflowArt'

interface StepGroup {
  readonly scope: WorkflowStep['scope']
  readonly steps: readonly WorkflowStep[]
}

/** 把相鄰且 scope 相同的步驟併成一組，文字版據此把批次步驟縮排在主幹底下。 */
function groupByScope(steps: readonly WorkflowStep[]): readonly StepGroup[] {
  const groups: { scope: WorkflowStep['scope']; steps: WorkflowStep[] }[] = []
  for (const step of steps) {
    const last = groups.at(-1)
    if (last !== undefined && last.scope === step.scope) {
      last.steps.push(step)
    } else {
      groups.push({ scope: step.scope, steps: [step] })
    }
  }
  return groups
}

function StepRow({
  step,
  loops,
  labels,
}: {
  readonly step: WorkflowStep
  readonly loops: readonly WorkflowLoop[]
  readonly labels: WorkflowLabels
}) {
  // 同一原因有多個起點時，讀到最後一個起點才補充一次。
  const returns = loops.filter((loop) => loop.from.at(-1) === step.id)
  return (
    <li className="flow-entry">
      <span className={step.actor === 'human' ? 'text-accent' : 'text-agent'}>
        <StepArt {...step} />
      </span>
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <strong className="font-semibold text-fg">{step.title}</strong>
          <span className="flex items-center gap-1 font-mono text-xs text-muted">
            <WorkflowMark {...step} />
            {step.gate ? labels.gate : labels[step.actor]}
          </span>
          {step.optional && <span className="font-mono text-xs text-muted">{labels.optional}</span>}
        </div>
        <p id={`workflow-${step.id}`} className="mt-1 scroll-mt-32 text-pretty text-muted">
          {step.detail}
        </p>
        {returns.map((loop) => (
          <p key={loop.id} id={`workflow-${loop.id}`}
            className="mt-2 flex scroll-mt-32 items-start gap-2 text-sm text-pretty text-fg">
            <ReturnMark />
            {loop.reason}
          </p>
        ))}
      </div>
    </li>
  )
}

function WorkflowList({ approach }: { readonly approach: Site['approach'] }) {
  const { workflow, workflowLoops, workflowLabels: labels } = approach
  return (
    <details className="flow-list">
      <summary>
        <svg width="20" height="20" viewBox="0 0 20 20" className="wf-line" aria-hidden="true">
          <path d="M3 5h.1M3 10h.1M3 15h.1M7 5h10M7 10h10M7 15h10" />
        </svg>
        {labels.viewFullWorkflow}
        <svg width="18" height="18" viewBox="0 0 18 18" className="wf-line" aria-hidden="true">
          <path d="m4 7 5 5 5-5" />
        </svg>
      </summary>
      <ol className="flow-outline">
        {groupByScope(workflow).map((group) =>
          group.scope === 'batch' ? (
            <li key="batch" className="flow-inset">
              <span className="font-mono text-xs text-muted">{labels.batch}</span>
              <ol>
                {group.steps.map((step) => <StepRow key={step.id} step={step} loops={workflowLoops} labels={labels} />)}
              </ol>
            </li>
          ) : (
            group.steps.map((step) => <StepRow key={step.id} step={step} loops={workflowLoops} labels={labels} />)
          ),
        )}
      </ol>
    </details>
  )
}

/** `calendar` 是建置時取得的 GitHub 貢獻日曆；取不到時省略，結尾的貢獻格子整塊不輸出。 */
export function Approach({
  content,
  calendar,
}: {
  readonly content: SiteContent
  readonly calendar?: ContributionCalendar | undefined
}) {
  const { site, locale } = content
  const { title, statement, responsibilities, workflow, workflowNote } = site.approach
  return (
    <section
      id="approach"
      className="border-b border-line py-10 md:py-16"
      aria-labelledby="approach-title"
      data-reveal="pen"
    >
      <div className="px-approach-gutter mx-auto max-w-approach">
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10 lg:gap-20">
          <div>
            <h2
              id="approach-title"
              aria-label={title}
              className={displayTitle}
              data-reveal-item=""
            >
              <SectionPath content={content} section="approach" />
              <SplitText text={pixelText(title)} lang={locale.htmlLang} />
            </h2>
            <p className="mt-4 text-pretty leading-relaxed md:text-lg md:leading-loose" data-reveal-item="">
              {statement}
            </p>
          </div>
          {responsibilities.length > 0 && (
            <ul className="grid gap-3 text-sm text-pretty text-muted lg:text-base">
              {responsibilities.map((item) => (
                <li
                  key={item}
                  data-reveal-item=""
                  className="flex gap-3 before:mt-[0.85em] before:h-px before:w-3 before:shrink-0 before:bg-accent"
                >
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
        {workflow.length > 0 && (
          <div data-reveal="">
            <Workflow approach={site.approach} />
            <p className="mt-3 text-sm text-pretty text-muted md:text-center">{workflowNote}</p>
            <WorkflowList approach={site.approach} />
          </div>
        )}
        {calendar && <Activity calendar={calendar} copy={content.activity.activityCopy} lines={content.activity.ghostLines} />}
      </div>
    </section>
  )
}
