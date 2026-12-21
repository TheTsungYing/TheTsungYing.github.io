import { activityCopy, ghostLines } from './activity'
import { capabilities } from './capabilities'
import {
  featuredProjects,
  findProject,
  projectAnchorId,
  projects,
  secondaryProjects,
} from './projects'
import { emailHref, pillars, site } from './site'
import type { PillarId, Project } from './types'

export type * from './types'
export type { ProjectSlug } from './projects'
export {
  activityCopy,
  capabilities,
  featuredProjects,
  findProject,
  emailHref,
  ghostLines,
  pillars,
  projectAnchorId,
  projects,
  secondaryProjects,
  site,
}

/** 技術標籤與使用該技術的專案，依專案數量由多到少排列。 */
export interface TechUsage {
  readonly name: string
  readonly projects: readonly Project[]
}

/** 由專案清單彙整技術標籤；其他語言的專案清單也用同一套規則（src/data/localize.ts）。 */
export function buildTechIndex(source: readonly Project[]): readonly TechUsage[] {
  const usage = new Map<string, Project[]>()
  for (const project of source) {
    for (const name of project.stack) {
      const list = usage.get(name)
      if (list === undefined) {
        usage.set(name, [project])
      } else {
        list.push(project)
      }
    }
  }
  return [...usage.entries()]
    .map(([name, list]) => ({ name, projects: list }))
    .toSorted((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name))
}

/** 由專案的 `stack` 彙整而成，不需要另外維護。 */
export const techIndex: readonly TechUsage[] = buildTechIndex(projects)

/**
 * 本站原始碼的 repo 網址，由 `site.profiles` 的 GitHub 個人頁面與 `site.url` 組成：
 * GitHub Pages 的使用者網站放在 `<帳號>/<帳號>.github.io`。網域與帳號對不上時讓建置失敗。
 */
export const sourceRepository: string = repositoryOf(site.profiles, site.url)

function repositoryOf(profiles: typeof site.profiles, url: string): string {
  const profile = profiles.map((item) => new URL(item.href)).find((href) => href.hostname === 'github.com')
  const owner = profile?.pathname.split('/').filter(Boolean)[0]
  const host = new URL(url).hostname
  if (!owner || host.toLowerCase() !== `${owner}.github.io`.toLowerCase()) {
    throw new Error(`無法由 GitHub 個人頁面與網站網址組出原始碼的 repo：${profile?.href ?? '（沒有 GitHub 個人頁面）'}、${url}`)
  }
  return `https://github.com/${owner}/${owner}.github.io`
}

export function projectsByPillar(pillar: PillarId): readonly Project[] {
  return featuredProjects.filter((project) => project.pillars.includes(pillar))
}

/** 建置時檢查資料的一致性，違反時直接讓建置失敗。 */
function assertDataIntegrity(): void {
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
  const seen = new Set<string>()
  for (const project of projects) {
    if (!slugPattern.test(project.slug)) {
      throw new Error(`專案 slug 格式不符：${project.slug}`)
    }
    if (seen.has(project.slug)) {
      throw new Error(`專案 slug 重複：${project.slug}`)
    }
    seen.add(project.slug)
    // 其他語言的文字以決定的 id 對應：id 格式與 slug 相同，同一專案內不可重複。
    const decisionIds = new Set<string>()
    for (const decision of project.decisions) {
      if (!slugPattern.test(decision.id) || decisionIds.has(decision.id)) {
        throw new Error(`專案 ${project.slug} 的決定 id 格式不符或重複：${decision.id}`)
      }
      decisionIds.add(decision.id)
    }
    for (const link of project.links) {
      if (!link.href.startsWith('https://')) {
        throw new Error(`專案 ${project.slug} 的連結必須使用 https：${link.href}`)
      }
    }
  }
  if (!site.url.startsWith('https://') || !site.url.endsWith('/')) {
    throw new Error(`網站網址必須以 https:// 開頭並以斜線結尾：${site.url}`)
  }
  // 信箱會原樣放進 mailto: 連結、Markdown 與 JSON-LD：只允許一個 @、不含空白與會被解讀的符號。
  if (!/^[A-Za-z0-9.+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(site.email)) {
    throw new Error('聯絡信箱的格式不符：只能是 名稱@網域，不含空白與特殊符號')
  }
}

assertDataIntegrity()
