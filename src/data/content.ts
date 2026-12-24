/**
 * 取得某一種語言的全部內容：頁面版面（src/layouts/HomePage.astro）、`<head>` 與 `/llms.txt` 的唯一入口。
 *
 * 元件不直接匯入 `src/data/` 的內容，由頁面以 `contentFor(locale)` 取得後用 props 傳入。
 * 繁體中文回傳的就是各資料檔現有的匯出物件。
 *
 * 新增語言時，該語言的內容必須符合 `SiteContent`：文字類資料以 `Localized<typeof 中文資料>` 定型，
 * 少了鍵或結構不同會在型別檢查時失敗（多了鍵的條件見 `Localized`）；專案以 slug 與決定的 `id` 對應（見 `ProjectTexts`），
 * 連結網址、出處、技術名稱等與語言無關的欄位只在 projects.ts 留一份。
 */

import * as activity from './activity'
import { capabilities } from './capabilities'
import * as exhibits from './exhibits'
import {
  buildTechIndex,
  emailHref,
  featuredProjects,
  findProject,
  pillars,
  projects,
  projectsByPillar,
  secondaryProjects,
  site,
  sourceRepository,
  techIndex,
} from './index'
import type { TechUsage } from './index'
import * as enActivity from './en/activity'
import { capabilityTexts as enCapabilityTexts } from './en/capabilities'
import * as enExhibits from './en/exhibits'
import * as enHumans from './en/humans'
import * as enLabels from './en/labels'
import { projectTexts as enProjectTexts } from './en/projects'
import { pillarTexts as enPillarTexts, siteText as enSiteText } from './en/site'
import * as enSky from './en/sky'
import * as enTerminal from './en/terminal'
import { localizeCapabilities, localizePillars, localizeProjects, localizeSite, projectCollections } from './localize'
import * as humans from './humans'
import * as labels from './labels'
import { alternatesOf, localeOf } from './locales'
import type { KnownLocale, Locale, LocaleId } from './locales'
import type { ProjectData, ProjectSlug } from './projects'
import * as sky from './sky'
import * as terminal from './terminal'
import type { CapabilityId } from './capabilities'
import type { WorkflowLoopId, WorkflowStepId } from './site'
import type { Capability, Pillar, PillarId, Project, SectionId, Site, WorkflowLabels } from './types'

/**
 * 把中文資料的型別放寬成「同樣結構、任意文字」：字串字面值變成 `string`，函式保留參數、回傳值放寬，
 * 固定長度的陣列（`as const` 的 tuple，例如月份）保留長度，其餘陣列與物件逐層放寬。
 *
 * 其他語言的每一個匯出物件都要直接寫成 `export const x = {...} as const satisfies Localized<typeof 中文的 x>`：
 * 物件字面值才會檢查多出的鍵；先宣告再指定給 `SiteContent` 時，TypeScript 只檢查缺少的鍵與型別。
 */
export type Localized<T> = T extends RegExp
  ? RegExp
  : T extends string
    ? string
    : T extends (...args: infer A) => infer R
      ? (...args: A) => Localized<R>
      : T extends readonly unknown[]
        ? number extends T['length']
          ? readonly Localized<T[number]>[]
          : { readonly [K in keyof T]: Localized<T[K]> }
        : T extends object
          ? { readonly [K in keyof T]: Localized<T[K]> }
          : T

/** 專案中隨語言改變的文字；其餘欄位（slug、連結網址、出處、技術、授權、指令等）共用 projects.ts 的那一份。 */
export interface DecisionText {
  readonly title: string
  readonly detail: string
}

/**
 * 某一個專案在其他語言的文字。`Ids` 是該專案決定的 `id`：每一則決定都要有對應的翻譯，
 * 不依陣列順序對應。
 */
export interface ProjectText<Ids extends string = string> {
  readonly tagline: string
  readonly summary: string
  readonly stage: string
  readonly facts: readonly string[]
  readonly caveats: readonly string[]
  /** `source` 只在出處有這個語言的版本時提供（例如 repo 的英文 README），沒有時沿用原資料的網址。 */
  readonly decisions: Readonly<Record<Ids, DecisionText & { readonly source?: string }>>
  /** 連結文字，鍵是連結的網址。 */
  readonly links?: Readonly<Record<string, string>>
  /** 「建立於」的說明，鍵是出處的網址。 */
  readonly credits?: Readonly<Record<string, string>>
  readonly installLabel?: string
  readonly imageAlt?: string
  readonly imageCaption?: string
  readonly thumbnailAlt?: string
}

/** 某個專案（以 slug 指定）在 projects.ts 裡的決定 `id`。 */
export type DecisionIds<S extends ProjectSlug> = Extract<ProjectData, { readonly slug: S }>['decisions'][number]['id']

/** 其他語言的全部專案文字：每個 slug 都要有，每個專案的每一則決定都要有。 */
export type ProjectTexts = { readonly [S in ProjectSlug]: ProjectText<DecisionIds<S>> }

/**
 * 其他語言的網站文字。名字、網址、帳號、信箱、個人連結、區塊路徑與分享預覽圖的寬高共用 site.ts 的那一份；
 * 分享預覽圖的替代文字由名字、`role` 與 `tagline` 組成。流程步驟與退回情況以 id 對應，不依陣列順序。
 * 404 頁標題上方的終端機輸出每種語言相同，共用 site.ts 的那一份；印在 console 的文字只用預設語言的，不另外翻譯。
 */
export interface SiteText {
  /** 404 頁：標題、內文與回到該語言首頁的連結文字。 */
  readonly notFound: { readonly title: string; readonly description: string; readonly home: string }
  /** 該語言的分享預覽圖路徑，由 scripts/build-og-image.mjs 產生，寬高與 site.ts 的那一張相同。 */
  readonly ogImageSrc: string
  readonly role: string
  readonly tagline: string
  readonly highlight: string
  readonly description: string
  readonly intro: readonly string[]
  readonly greeting: string
  readonly footerNote: readonly string[]
  readonly approach: {
    readonly title: string
    readonly statement: string
    readonly responsibilities: readonly string[]
    readonly workflow: { readonly [Id in WorkflowStepId]: DecisionText }
    readonly workflowLoops: { readonly [Id in WorkflowLoopId]: { readonly reason: string } }
    readonly workflowLabels: WorkflowLabels
    readonly workflowNote: string
  }
}

/** 其他語言的「我在意的三件事」，以支柱的 id 對應。 */
export type PillarTexts = { readonly [Id in PillarId]: { readonly title: string; readonly description: string } }

/** 其他語言的「我負責的工作」，以能力的 id 對應；佐證專案共用 capabilities.ts 的那一份。 */
export type CapabilityTexts = { readonly [Id in CapabilityId]: { readonly title: string; readonly description: string } }

/** 頁首導覽列前三個連結的文字，鍵是區塊的 id。沒有提供時使用區塊的大標題。 */
export type NavLabels = { readonly [Id in Exclude<SectionId, 'more'>]: string }

/** 一種語言頁面需要的全部內容。頁面、`<head>` 與 `/llms.txt` 都只從這裡取用。 */
export interface SiteContent {
  readonly locale: Locale
  /** 這一頁的所有語言版本（含自己），給語言切換與 hreflang 使用；這個語言未公開或只有一種公開時是空的。 */
  readonly alternates: readonly KnownLocale[]
  readonly site: Site
  /** 寄信用的 `mailto:` 網址。 */
  readonly emailHref: string
  /** 本站原始碼的 repo 網址。 */
  readonly sourceRepository: string
  readonly pillars: readonly Pillar[]
  readonly projects: readonly Project[]
  readonly featuredProjects: readonly Project[]
  readonly secondaryProjects: readonly Project[]
  readonly findProject: (slug: ProjectSlug) => Project
  readonly projectsByPillar: (pillar: PillarId) => readonly Project[]
  readonly capabilities: readonly Capability<ProjectSlug>[]
  readonly techIndex: readonly TechUsage[]
  /** 區塊標題、欄位標籤、組字用的連接詞與標點（labels.ts）。 */
  readonly labels: Localized<typeof labels>
  /** 給看原始碼的人的文字：HTML 註解與 `/humans.txt`（humans.ts）。 */
  readonly humans: Localized<typeof humans>
  /** 主要專案的展示文字（exhibits.ts）。 */
  readonly exhibits: Localized<typeof exhibits>
  /** 首頁天空的介面文字與天體名稱（sky.ts）。 */
  readonly sky: Localized<typeof sky>
  /** 貢獻格子與幽靈台詞（activity.ts）。 */
  readonly activity: Localized<typeof activity>
  /**
   * 頁首導覽列的連結文字；區塊大標題太長的語言才提供，沒有時使用大標題。
   */
  readonly navLabels?: NavLabels
  /**
   * 隱藏的終端機（terminal.ts）。尚未翻譯的語言不提供：頁尾不輸出終端機按鈕，也就不註冊快速鍵。
   */
  readonly terminal?: Localized<typeof terminal>
}

const zhHant: SiteContent = {
  locale: localeOf('zh-Hant'),
  alternates: alternatesOf('zh-Hant'),
  site,
  emailHref,
  sourceRepository,
  pillars,
  projects,
  featuredProjects,
  secondaryProjects,
  findProject,
  projectsByPillar,
  capabilities,
  techIndex,
  labels,
  humans,
  exhibits,
  sky,
  activity,
  terminal,
}

/** 英文：文字取自 src/data/en/，其餘沿用繁體中文的資料。 */
const en: SiteContent = {
  locale: localeOf('en'),
  alternates: alternatesOf('en'),
  site: localizeSite(site, enSiteText),
  emailHref,
  sourceRepository,
  pillars: localizePillars(pillars, enPillarTexts),
  ...projectCollections(localizeProjects(projects, enProjectTexts), buildTechIndex),
  capabilities: localizeCapabilities(capabilities, enCapabilityTexts),
  labels: enLabels,
  humans: enHumans,
  navLabels: enLabels.navLabels,
  exhibits: enExhibits,
  sky: enSky,
  activity: enActivity,
  terminal: enTerminal,
}

const contents: Readonly<Record<LocaleId, SiteContent>> = {
  'zh-Hant': zhHant,
  en,
}

/** 取得某一種語言的全部內容。 */
export function contentFor(locale: LocaleId): SiteContent {
  return contents[locale]
}
