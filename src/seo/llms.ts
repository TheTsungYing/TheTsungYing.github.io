/**
 * 產生建置時輸出的 `llms.txt` 全文：給 AI 讀的 Markdown，把整個網站的內容整理成文字。
 * 每種語言一份，由 `src/pages/llms.txt.ts`（中文，`/llms.txt`）與 `src/pages/en/llms.txt.ts`（英文，`/en/llms.txt`）輸出；
 * 隱藏終端機的 `cat llms.txt` 向同源取得該語言的檔案。
 *
 * - 每一段文字都取自頁面傳入的 `SiteContent`（`contentFor(locale)` 的結果）。小節標題、欄位標籤與連接用的標點
 *   也從資料取用（`exhibits.collection`、`site.approach`、`labels`），與頁面共用同一份；本檔案自己只寫 Markdown 標記。
 * - 輸出只取決於 `src/data/`：不讀時間、不連網，不放建置時向 GitHub 取得的資料（貢獻格子、專案狀態列），
 *   也不放幽靈台詞、終端機回應、彩蛋與 404 頁文字。
 * - 格式：UTF-8、LF 換行、結尾一個換行，不含 HTML。連結一律是絕對網址（信箱是 mailto:），站內位置是該語言首頁的網址加上專案錨點。
 */

import type { SiteContent } from '../data/content'
import type { Project, WorkflowStep } from '../data/types'
import { projectAnchorId } from '../lib/anchors'
import {
  escapeMarkdown,
  escapeMarkdownHeading,
  escapeMarkdownLine,
  markdownCodeSpan,
  markdownLink,
  toAbsoluteUrl,
} from './escape'
import { homeUrl } from './homeUrl'

/** 檔名；放在各語言首頁的路徑底下。 */
const LLMS_FILENAME = 'llms.txt'

/** 連到頁面上該專案卡片的絕對網址。 */
function projectLink(content: SiteContent, project: Project): string {
  return markdownLink(project.name, toAbsoluteUrl(homeUrl(content.site, content.locale), `#${projectAnchorId(project.slug)}`))
}

/** 標籤加冒號，接一串連到頁內專案的連結；沒有專案時不輸出。 */
function projectList(content: SiteContent, label: string, projects: readonly Project[]): readonly string[] {
  if (projects.length === 0) {
    return []
  }
  const { colon, listSeparator } = content.labels.phrasing
  const list = projects.map((project) => projectLink(content, project)).join(listSeparator)
  return [`${escapeMarkdownLine(label)}${colon}${list}`]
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

function intro(content: SiteContent): readonly string[] {
  const { site } = content
  return [
    heading(1, site.name),
    `> ${escapeMarkdownLine(site.role)}${content.labels.phrasing.colon}${escapeMarkdown(site.tagline)}`,
    escapeMarkdownLine(site.highlight),
    ...site.intro.map(escapeMarkdownLine),
    bullets([
      markdownLink(site.name, homeUrl(site, content.locale)),
      ...site.profiles.map((profile) => markdownLink(profile.label, profile.href)),
      // 其他已公開語言的同一份檔案，以語言標籤標示；連結文字用 ASCII，英文版與英文終端機因此不會出現中文字。
      ...content.alternates
        .filter((other) => other.id !== content.locale.id)
        .map((other) =>
          markdownLink(
            `${LLMS_FILENAME}${content.labels.phrasing.parenthetical(other.hreflang)}`,
            toAbsoluteUrl(homeUrl(site, other), LLMS_FILENAME),
          ),
        ),
    ]),
  ]
}

function focusAreas(content: SiteContent): readonly string[] {
  const { collection } = content.exhibits
  return [
    heading(2, collection.focus),
    ...content.pillars.flatMap((pillar) => [
      heading(3, pillar.title),
      escapeMarkdownLine(pillar.description),
      ...projectList(content, collection.related, content.projectsByPillar(pillar.id)),
    ]),
  ]
}

/** 流程的一個步驟：標題、誰做或是否等核准（與頁面文字版的標示相同）、說明，以及從這一步退回的情況。 */
function workflowStep(
  content: SiteContent,
  step: WorkflowStep,
  number: number,
  indent: string,
): readonly string[] {
  const { workflowLabels: labels, workflowLoops } = content.site.approach
  const { colon, parenthetical, tagSeparator } = content.labels.phrasing
  const tags = [step.gate === true ? labels.gate : labels[step.actor]]
  if (step.optional === true) {
    tags.push(labels.optional)
  }
  const marker = `${number}. `
  const lines = [
    `${indent}${marker}**${escapeMarkdown(step.title)}**${parenthetical(tags.map(escapeMarkdown).join(tagSeparator))}${colon}${escapeMarkdown(step.detail)}`,
  ]
  // 與頁面相同：同一原因有多個起點時，寫在最後一個起點之下。
  for (const loop of workflowLoops.filter((candidate) => candidate.from.at(-1) === step.id)) {
    lines.push(`${indent}${' '.repeat(marker.length)}- ${escapeMarkdownLine(loop.reason)}`)
  }
  return lines
}

/** 流程步驟依序編號；相鄰的批次步驟併成一項，縮排在主幹底下，與頁面文字版的結構相同。 */
function workflow(content: SiteContent): string | undefined {
  const { workflow: steps, workflowLabels: labels } = content.site.approach
  const { colon } = content.labels.phrasing
  const lines: string[] = []
  let number = 0
  let batchNumber = 0
  let previous: WorkflowStep['scope'] | undefined
  for (const step of steps) {
    if (step.scope === 'batch') {
      if (previous !== 'batch') {
        number += 1
        batchNumber = 0
        lines.push(`${number}. ${escapeMarkdownLine(labels.batch)}${colon}`)
      }
      batchNumber += 1
      lines.push(...workflowStep(content, step, batchNumber, ' '.repeat(`${number}. `.length)))
    } else {
      number += 1
      lines.push(...workflowStep(content, step, number, ''))
    }
    previous = step.scope
  }
  return lines.length === 0 ? undefined : lines.join('\n')
}

function approach(content: SiteContent): readonly string[] {
  const { title, statement, responsibilities, workflowNote } = content.site.approach
  const steps = workflow(content)
  return [
    heading(2, title),
    escapeMarkdownLine(statement),
    ...(responsibilities.length > 0 ? [bullets(responsibilities.map(escapeMarkdownLine))] : []),
    ...(steps === undefined ? [] : [steps, escapeMarkdownLine(workflowNote)]),
  ]
}

function work(content: SiteContent): readonly string[] {
  const { sectionTitles, capabilityLabels } = content.labels
  return [
    heading(2, sectionTitles.capabilities),
    ...content.capabilities.flatMap((capability) => [
      heading(3, capability.title),
      escapeMarkdownLine(capability.description),
      ...projectList(content, capabilityLabels.evidence, capability.evidence.map(content.findProject)),
    ]),
  ]
}

function listOrUndefined(items: readonly string[]): string | undefined {
  return items.length === 0 ? undefined : bullets(items)
}

/** 主要專案：卡片上的全部內容（展示互動與狀態列除外），依規格的順序；沒有資料的欄位不輸出。 */
function featured(content: SiteContent, project: Project): readonly string[] {
  const { install, license } = project
  const { projectLabels, phrasing } = content.labels
  const { collection } = content.exhibits
  const { colon } = phrasing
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
          return `**${escapeMarkdown(decision.title)}**${colon}${escapeMarkdown(decision.detail)}${source}`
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
          (credit) => `${markdownLink(credit.label, credit.href)}${colon}${escapeMarkdown(credit.note)}`,
        ),
      ),
    ),
    ...stack(content, project),
    ...subsection(
      4,
      collection.install,
      install === undefined
        ? undefined
        : `${escapeMarkdownLine(install.label)}${colon}${markdownCodeSpan(install.command)}`,
    ),
    ...links(content, project),
    ...subsection(4, projectLabels.license, license === undefined ? undefined : escapeMarkdownLine(license)),
  ]
}

function stack(content: SiteContent, project: Project): readonly string[] {
  const [first, ...rest] = project.stack
  if (first === undefined) {
    return []
  }
  return subsection(
    4,
    content.labels.projectLabels.stack,
    [escapeMarkdownLine(first), ...rest.map(escapeMarkdown)].join(content.labels.phrasing.listSeparator),
  )
}

function links(content: SiteContent, project: Project): readonly string[] {
  return subsection(
    4,
    content.labels.projectLabels.links,
    listOrUndefined(project.links.map((link) => markdownLink(link.label, link.href))),
  )
}

/** 其他專案：與頁面相同，只有階段（摘要已以它開頭時省略）、摘要、使用技術與連結。 */
function secondary(content: SiteContent, project: Project): readonly string[] {
  return [
    heading(3, project.name),
    ...(project.summary.startsWith(project.stage) ? [] : [escapeMarkdownLine(project.stage)]),
    escapeMarkdownLine(project.summary),
    ...stack(content, project),
    ...links(content, project),
  ]
}

/** 文末的聯絡方式：信箱與個人頁面，標籤後接冒號與連結，連結文字就是網址本身。 */
function contact(content: SiteContent): readonly string[] {
  const { site, emailHref } = content
  const { contactLabels, phrasing } = content.labels
  const { colon } = phrasing
  return [
    heading(2, contactLabels.title),
    bullets([
      `${escapeMarkdownLine(contactLabels.email)}${colon}${markdownLink(site.email, emailHref)}`,
      ...site.profiles.map(
        (profile) => `${escapeMarkdownLine(profile.label)}${colon}${markdownLink(profile.href, profile.href)}`,
      ),
    ]),
  ]
}

/** 回傳 llms.txt 全文。區塊之間空一行，結尾一個換行。 */
export function renderLlmsTxt(content: SiteContent): string {
  const { featuredProjects, secondaryProjects } = content
  const blocks = [
    ...intro(content),
    ...focusAreas(content),
    ...approach(content),
    ...work(content),
    ...(featuredProjects.length > 0
      ? [
          heading(2, content.exhibits.collection.title),
          ...featuredProjects.flatMap((project) => featured(content, project)),
        ]
      : []),
    ...(secondaryProjects.length > 0
      ? [
          heading(2, content.labels.sectionTitles.more),
          ...secondaryProjects.flatMap((project) => secondary(content, project)),
        ]
      : []),
    ...contact(content),
  ]
  return `${blocks.join('\n\n')}\n`
}
