/**
 * 產生建置時輸出的 `llms.txt` 全文：給 AI 讀的 Markdown，把整個網站的內容整理成文字。
 * 由 `src/pages/llms.txt.ts` 端點輸出；隱藏終端機的 `cat llms.txt` 向同源取得同一個檔案。
 *
 * - 每一段文字都取自 `src/data/`。小節標題與欄位標籤也從資料取用（`collection`、`site.approach`、
 *   `src/data/labels.ts`），與頁面共用同一份；本檔案自己只寫 Markdown 標記與連接用的標點。
 * - 輸出只取決於 `src/data/`：不讀時間、不連網，不放建置時向 GitHub 取得的資料（貢獻格子、專案狀態列），
 *   也不放幽靈台詞、終端機回應、彩蛋與 404 頁文字。
 * - 格式：UTF-8、LF 換行、結尾一個換行，不含 HTML。連結一律是絕對網址（信箱是 mailto:），站內位置是 `site.url` 加上專案錨點。
 */

import {
  capabilities,
  emailHref,
  featuredProjects,
  findProject,
  pillars,
  projectAnchorId,
  projectsByPillar,
  secondaryProjects,
  site,
} from '../data'
import type { Project, WorkflowStep } from '../data'
import { collection } from '../data/exhibits'
import { capabilityLabels, contactLabels, projectLabels, sectionTitles } from '../data/labels'
import {
  escapeMarkdown,
  escapeMarkdownHeading,
  escapeMarkdownLine,
  markdownCodeSpan,
  markdownLink,
  toAbsoluteUrl,
} from './escape'

/** 清單項目之間的分隔，與頁面上的中文列舉相同。 */
const LIST_SEPARATOR = '、'
/** 欄位標籤與內容之間的冒號。 */
const COLON = '：'

/** 連到頁面上該專案卡片的絕對網址。 */
function projectLink(project: Project): string {
  return markdownLink(project.name, toAbsoluteUrl(site.url, `#${projectAnchorId(project.slug)}`))
}

/** 標籤加冒號，接一串連到頁內專案的連結；沒有專案時不輸出。 */
function projectList(label: string, projects: readonly Project[]): readonly string[] {
  if (projects.length === 0) {
    return []
  }
  return [`${escapeMarkdownLine(label)}${COLON}${projects.map(projectLink).join(LIST_SEPARATOR)}`]
}

/** ATX 標題：`level` 個 `#` 加上跳脫後的標題文字。 */
function heading(level: number, title: string): string {
  return `${'#'.repeat(level)} ${escapeMarkdownHeading(title)}`
}

function bullets(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join('\n')
}

/** 小節：標題與內容；內容為空時整個小節不輸出。 */
function subsection(level: number, title: string, body: string | undefined): readonly string[] {
  if (body === undefined || body === '') {
    return []
  }
  return [heading(level, title), body]
}

function intro(): readonly string[] {
  return [
    heading(1, site.name),
    `> ${escapeMarkdownLine(site.role)}${COLON}${escapeMarkdown(site.tagline)}`,
    ...site.intro.map(escapeMarkdownLine),
    bullets([
      markdownLink(site.name, site.url),
      ...site.profiles.map((profile) => markdownLink(profile.label, profile.href)),
    ]),
  ]
}

function focusAreas(): readonly string[] {
  return [
    heading(2, collection.focus),
    ...pillars.flatMap((pillar) => [
      heading(3, pillar.title),
      escapeMarkdownLine(pillar.description),
      ...projectList(collection.related, projectsByPillar(pillar.id)),
    ]),
  ]
}

/** 流程的一個步驟：標題、誰做或是否等核准（與頁面文字版的標示相同）、說明，以及從這一步退回的情況。 */
function workflowStep(step: WorkflowStep, number: number, indent: string): readonly string[] {
  const { workflowLabels: labels, workflowLoops } = site.approach
  const tags = [step.gate === true ? labels.gate : labels[step.actor]]
  if (step.optional === true) {
    tags.push(labels.optional)
  }
  const marker = `${number}. `
  const lines = [
    `${indent}${marker}**${escapeMarkdown(step.title)}**（${tags.map(escapeMarkdown).join('，')}）${COLON}${escapeMarkdown(step.detail)}`,
  ]
  // 與頁面相同：同一原因有多個起點時，寫在最後一個起點之下。
  for (const loop of workflowLoops.filter((candidate) => candidate.from.at(-1) === step.id)) {
    lines.push(`${indent}${' '.repeat(marker.length)}- ${escapeMarkdownLine(loop.reason)}`)
  }
  return lines
}

/** 流程步驟依序編號；相鄰的批次步驟併成一項，縮排在主幹底下，與頁面文字版的結構相同。 */
function workflow(): string | undefined {
  const { workflow: steps, workflowLabels: labels } = site.approach
  const lines: string[] = []
  let number = 0
  let batchNumber = 0
  let previous: WorkflowStep['scope'] | undefined
  for (const step of steps) {
    if (step.scope === 'batch') {
      if (previous !== 'batch') {
        number += 1
        batchNumber = 0
        lines.push(`${number}. ${escapeMarkdownLine(labels.batch)}${COLON}`)
      }
      batchNumber += 1
      lines.push(...workflowStep(step, batchNumber, ' '.repeat(`${number}. `.length)))
    } else {
      number += 1
      lines.push(...workflowStep(step, number, ''))
    }
    previous = step.scope
  }
  return lines.length === 0 ? undefined : lines.join('\n')
}

function approach(): readonly string[] {
  const { title, statement, responsibilities, workflowNote } = site.approach
  const steps = workflow()
  return [
    heading(2, title),
    escapeMarkdownLine(statement),
    ...(responsibilities.length > 0 ? [bullets(responsibilities.map(escapeMarkdownLine))] : []),
    ...(steps === undefined ? [] : [steps, escapeMarkdownLine(workflowNote)]),
  ]
}

function work(): readonly string[] {
  return [
    heading(2, sectionTitles.capabilities),
    ...capabilities.flatMap((capability) => [
      heading(3, capability.title),
      escapeMarkdownLine(capability.description),
      ...projectList(capabilityLabels.evidence, capability.evidence.map(findProject)),
    ]),
  ]
}

function listOrUndefined(items: readonly string[]): string | undefined {
  return items.length === 0 ? undefined : bullets(items)
}

/** 主要專案：卡片上的全部內容（展示互動與狀態列除外），依規格的順序；沒有資料的欄位不輸出。 */
function featured(project: Project): readonly string[] {
  const { install, license } = project
  return [
    heading(3, project.name),
    escapeMarkdownLine(project.tagline),
    escapeMarkdownLine(project.summary),
    escapeMarkdownLine(project.stage),
    ...subsection(
      4,
      projectLabels.decisions,
      listOrUndefined(
        project.decisions.map((decision) => {
          const source =
            decision.source === undefined ? '' : ` ${markdownLink(projectLabels.source, decision.source)}`
          return `**${escapeMarkdown(decision.title)}**${COLON}${escapeMarkdown(decision.detail)}${source}`
        }),
      ),
    ),
    ...subsection(4, projectLabels.facts, listOrUndefined(project.facts.map(escapeMarkdownLine))),
    ...subsection(4, projectLabels.caveats, listOrUndefined(project.caveats.map(escapeMarkdownLine))),
    ...subsection(
      4,
      projectLabels.credits,
      listOrUndefined(
        (project.credits ?? []).map(
          (credit) => `${markdownLink(credit.label, credit.href)}${COLON}${escapeMarkdown(credit.note)}`,
        ),
      ),
    ),
    ...stack(project),
    ...subsection(
      4,
      collection.install,
      install === undefined
        ? undefined
        : `${escapeMarkdownLine(install.label)}${COLON}${markdownCodeSpan(install.command)}`,
    ),
    ...links(project),
    ...subsection(4, projectLabels.license, license === undefined ? undefined : escapeMarkdownLine(license)),
  ]
}

function stack(project: Project): readonly string[] {
  const [first, ...rest] = project.stack
  if (first === undefined) {
    return []
  }
  return subsection(
    4,
    projectLabels.stack,
    [escapeMarkdownLine(first), ...rest.map(escapeMarkdown)].join(LIST_SEPARATOR),
  )
}

function links(project: Project): readonly string[] {
  return subsection(
    4,
    projectLabels.links,
    listOrUndefined(project.links.map((link) => markdownLink(link.label, link.href))),
  )
}

/** 其他專案：與頁面相同，只有階段（摘要已以它開頭時省略）、摘要、使用技術與連結。 */
function secondary(project: Project): readonly string[] {
  return [
    heading(3, project.name),
    ...(project.summary.startsWith(project.stage) ? [] : [escapeMarkdownLine(project.stage)]),
    escapeMarkdownLine(project.summary),
    ...stack(project),
    ...links(project),
  ]
}

/** 文末的聯絡方式：信箱與個人頁面，標籤後接冒號與連結，連結文字就是網址本身。 */
function contact(): readonly string[] {
  return [
    heading(2, contactLabels.title),
    bullets([
      `${escapeMarkdownLine(contactLabels.email)}${COLON}${markdownLink(site.email, emailHref)}`,
      ...site.profiles.map(
        (profile) => `${escapeMarkdownLine(profile.label)}${COLON}${markdownLink(profile.href, profile.href)}`,
      ),
    ]),
  ]
}

/** 回傳 llms.txt 全文。區塊之間空一行，結尾一個換行。 */
export function renderLlmsTxt(): string {
  const blocks = [
    ...intro(),
    ...focusAreas(),
    ...approach(),
    ...work(),
    ...(featuredProjects.length > 0
      ? [heading(2, collection.title), ...featuredProjects.flatMap(featured)]
      : []),
    ...(secondaryProjects.length > 0
      ? [heading(2, sectionTitles.more), ...secondaryProjects.flatMap(secondary)]
      : []),
    ...contact(),
  ]
  return `${blocks.join('\n\n')}\n`
}
