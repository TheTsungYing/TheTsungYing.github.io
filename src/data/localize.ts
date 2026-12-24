/**
 * 把其他語言的文字合回共用的資料：專案、網站、支柱與能力。只在建置時由 content.ts 使用。
 *
 * 語言之外的欄位（slug、網址、出處網址、技術、授權、指令、圖片尺寸、流程步驟的執行者等）一律沿用繁體中文資料那一份。
 * 文字以 id、slug 或網址對應，不依陣列順序；對不上時以錯誤中止建置，不會默默留下中文。
 */

import type { CapabilityTexts, PillarTexts, ProjectText, ProjectTexts, SiteText } from './content'
import type { TechUsage } from './index'
import type { ProjectSlug } from './projects'
import type { Capability, Credit, ExternalLink, Pillar, PillarId, Project, ProjectImage, Site } from './types'

/** 依 id 取出翻譯；缺少時讓建置失敗。 */
function textFor<T>(texts: Readonly<Record<string, T>>, id: string, where: string): T {
  if (!Object.hasOwn(texts, id)) {
    throw new Error(`${where}缺少 ${id} 的翻譯`)
  }
  return texts[id] as T
}

/** 翻譯表裡有、資料裡沒有的鍵（拼錯或資料已移除）也讓建置失敗。 */
function assertNoExtraKeys(texts: Readonly<Record<string, unknown>> | undefined, known: readonly string[], where: string): void {
  if (texts === undefined) return
  const extra = Object.keys(texts).filter((key) => !known.includes(key))
  if (extra.length > 0) {
    throw new Error(`${where}有資料裡沒有的鍵：${extra.join('、')}`)
  }
}

/** 中日韓統一表意文字（含擴充 A）與全形標點；連結文字原本含這些字元時，其他語言必須提供翻譯。 */
const HAN_OR_FULLWIDTH = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uff00-\uffef]/u

function localizeLinks(project: Project, text: ProjectText): readonly ExternalLink[] {
  assertNoExtraKeys(text.links, project.links.map((link) => link.href), `專案 ${project.slug} 的 links `)
  return project.links.map((link) => {
    const label = text.links?.[link.href] ?? link.label
    if (HAN_OR_FULLWIDTH.test(label)) {
      throw new Error(`專案 ${project.slug} 的連結「${link.label}」（${link.href}）缺少翻譯`)
    }
    return { ...link, label }
  })
}

function localizeCredits(project: Project, text: ProjectText): readonly Credit[] | undefined {
  const credits = project.credits
  assertNoExtraKeys(text.credits, credits?.map((credit) => credit.href) ?? [], `專案 ${project.slug} 的 credits `)
  if (credits === undefined) return undefined
  return credits.map((credit) => ({
    ...credit,
    note: textFor(text.credits ?? {}, credit.href, `專案 ${project.slug} 的 credits `),
  }))
}

function localizeImage(
  image: ProjectImage | undefined,
  alt: string | undefined,
  caption: string | undefined,
  where: string,
): ProjectImage | undefined {
  if (image === undefined) {
    if (alt !== undefined || caption !== undefined) throw new Error(`${where}沒有圖片，卻提供了替代文字或說明`)
    return undefined
  }
  if (alt === undefined) throw new Error(`${where}缺少圖片的替代文字`)
  if ((image.caption === undefined) !== (caption === undefined)) throw new Error(`${where}的圖片說明與原資料對不上`)
  const { caption: _caption, ...rest } = image
  return caption === undefined ? { ...rest, alt } : { ...rest, alt, caption }
}

/** 把一種語言的專案文字合回 projects.ts 的專案資料，順序與原資料相同。 */
export function localizeProjects(base: readonly Project[], texts: ProjectTexts): readonly Project[] {
  assertNoExtraKeys(texts, base.map((project) => project.slug), '專案翻譯')
  return base.map((project) => {
    const text: ProjectText = textFor<ProjectText>(texts, project.slug, '專案翻譯')
    const where = `專案 ${project.slug} `
    assertNoExtraKeys(text.decisions, project.decisions.map((decision) => decision.id), `${where}的決定`)
    const install = project.install
    if ((install === undefined) !== (text.installLabel === undefined)) {
      throw new Error(`${where}的安裝指令說明與原資料對不上`)
    }
    const credits = localizeCredits(project, text)
    const image = localizeImage(project.image, text.imageAlt, text.imageCaption, `${where}的 image `)
    const thumbnail = localizeImage(project.thumbnail, text.thumbnailAlt, undefined, `${where}的 thumbnail `)
    const {
      credits: _credits,
      image: _image,
      thumbnail: _thumbnail,
      install: _install,
      ...shared
    } = project
    return {
      ...shared,
      tagline: text.tagline,
      summary: text.summary,
      stage: text.stage,
      facts: text.facts,
      caveats: text.caveats,
      decisions: project.decisions.map((decision) => ({
        ...decision,
        ...textFor(text.decisions, decision.id, `${where}的決定`),
      })),
      links: localizeLinks(project, text),
      ...(credits === undefined ? {} : { credits }),
      ...(install === undefined || text.installLabel === undefined ? {} : { install: { ...install, label: text.installLabel } }),
      ...(image === undefined ? {} : { image }),
      ...(thumbnail === undefined ? {} : { thumbnail }),
    }
  })
}

function byOrder(a: Project, b: Project): number {
  return a.order - b.order
}

/** 一種語言的專案清單與由它推導的分組、查詢與技術索引（與 projects.ts、index.ts 的中文版相同規則）。 */
export interface ProjectCollections {
  readonly projects: readonly Project[]
  readonly featuredProjects: readonly Project[]
  readonly secondaryProjects: readonly Project[]
  readonly findProject: (slug: ProjectSlug) => Project
  readonly projectsByPillar: (pillar: PillarId) => readonly Project[]
  readonly techIndex: readonly TechUsage[]
}

export function projectCollections(
  projects: readonly Project[],
  buildTechIndex: (source: readonly Project[]) => readonly TechUsage[],
): ProjectCollections {
  const featuredProjects = projects.filter((project) => project.tier === 'featured').toSorted(byOrder)
  const secondaryProjects = projects.filter((project) => project.tier === 'secondary').toSorted(byOrder)
  return {
    projects,
    featuredProjects,
    secondaryProjects,
    findProject: (slug) => {
      const project = projects.find((candidate) => candidate.slug === slug)
      if (project === undefined) throw new Error(`找不到專案：${slug}`)
      return project
    },
    projectsByPillar: (pillar) => featuredProjects.filter((project) => project.pillars.includes(pillar)),
    techIndex: buildTechIndex(projects),
  }
}

/** 把一種語言的網站文字合回 site.ts；名字、網址、信箱、個人連結與區塊路徑沿用原資料。 */
export function localizeSite(base: Site, text: SiteText): Site {
  const { approach } = base
  const workflowText: Readonly<Record<string, SiteText['approach']['workflow'][keyof SiteText['approach']['workflow']]>> =
    text.approach.workflow
  const loopText: Readonly<Record<string, { readonly reason: string }>> = text.approach.workflowLoops
  assertNoExtraKeys(workflowText, approach.workflow.map((step) => step.id), '開發流程步驟')
  assertNoExtraKeys(loopText, approach.workflowLoops.map((loop) => loop.id), '開發流程退回情況')
  return {
    ...base,
    role: text.role,
    tagline: text.tagline,
    highlight: text.highlight,
    description: text.description,
    intro: text.intro,
    greeting: text.greeting,
    footerNote: text.footerNote,
    notFound: { ...base.notFound, ...text.notFound },
    approach: {
      title: text.approach.title,
      statement: text.approach.statement,
      responsibilities: text.approach.responsibilities,
      workflow: approach.workflow.map((step) => ({ ...step, ...textFor(workflowText, step.id, '開發流程步驟') })),
      workflowLoops: approach.workflowLoops.map((loop) => ({ ...loop, ...textFor(loopText, loop.id, '開發流程退回情況') })),
      workflowLabels: text.approach.workflowLabels,
      workflowNote: text.approach.workflowNote,
    },
    // 分享預覽圖上印著文字，每種語言各有一張，寬高相同；替代文字依 site.ts 的規則由名字、職稱與標語組成。
    ...(base.ogImage === undefined
      ? {}
      : { ogImage: { ...base.ogImage, src: text.ogImageSrc, alt: `${base.name} · ${text.role} · ${text.tagline}` } }),
  }
}

export function localizePillars(base: readonly Pillar[], texts: PillarTexts): readonly Pillar[] {
  return base.map((pillar) => ({ ...pillar, ...texts[pillar.id] }))
}

export function localizeCapabilities<Slug extends string>(
  base: readonly Capability<Slug>[],
  texts: CapabilityTexts,
): readonly Capability<Slug>[] {
  const byId: Readonly<Record<string, { readonly title: string; readonly description: string }>> = texts
  assertNoExtraKeys(byId, base.map((capability) => capability.id), '能力項目')
  return base.map((capability) => ({ ...capability, ...textFor(byId, capability.id, '能力項目') }))
}
