/**
 * 產生建置時寫入 `<head>` 的 SEO 標籤，由 `src/layouts/BaseLayout.astro` 輸出。
 *
 * 所有內容來自頁面傳入的 `SiteContent`（`contentFor(locale)` 的結果），文件語言與 og:locale 取自其中的語言設定；
 * 本檔案只定義輸出格式與少數與內容無關的常數。
 * 不輸出 `<meta charset>`、viewport 與 favicon，三者由版面提供。
 */

import type { SiteContent } from '../data/content'
import type { Project, Site } from '../data/types'
import { escapeHtml, serializeJsonForScript, toAbsoluteUrl } from './escape'

/** 瀏覽器介面列的顏色，與網站深色底色一致。 */
const THEME_COLOR = '#0d1117'

/**
 * 可列為 `programmingLanguage` 的技術名稱白名單。
 * `stack` 中的框架、函式庫與服務不是程式語言，一律排除。
 */
const PROGRAMMING_LANGUAGES: ReadonlySet<string> = new Set(['Python', 'TypeScript', 'GLSL'])

/** 授權識別碼對應的 SPDX 網址；不在表中的授權不輸出 `license`。 */
const LICENSE_URLS: Readonly<Record<string, string>> = {
  MIT: 'https://spdx.org/licenses/MIT',
}

type JsonPrimitive = string | number | boolean | null
type JsonValue = JsonPrimitive | readonly JsonValue[] | { readonly [key: string]: JsonValue }
type JsonObject = { readonly [key: string]: JsonValue }

function metaName(name: string, content: string): string {
  return `<meta name="${escapeHtml(name)}" content="${escapeHtml(content)}">`
}

function metaProperty(property: string, content: string): string {
  return `<meta property="${escapeHtml(property)}" content="${escapeHtml(content)}">`
}

function pageTitle(content: SiteContent): string {
  const { site, labels } = content
  return `${site.name}${labels.phrasing.titleSeparator}${site.role}`
}

function websiteId(site: Site): string {
  return `${site.url}#website`
}

function personId(site: Site): string {
  return `${site.url}#person`
}

function repositoryUrl(project: Project): string | undefined {
  return project.links.find((link) => link.kind === 'repo')?.href
}

function licenseUrl(project: Project): string | undefined {
  const { license } = project
  if (license === undefined || !Object.hasOwn(LICENSE_URLS, license)) {
    return undefined
  }
  return LICENSE_URLS[license]
}

function programmingLanguages(project: Project): readonly string[] {
  return project.stack.filter((name) => PROGRAMMING_LANGUAGES.has(name))
}

function softwareSourceCode(project: Project, site: Site): JsonObject {
  const repository = repositoryUrl(project)
  const languages = programmingLanguages(project)
  const license = licenseUrl(project)
  return {
    '@type': 'SoftwareSourceCode',
    name: project.name,
    description: project.summary,
    ...(repository === undefined ? {} : { codeRepository: repository }),
    ...(languages.length === 0 ? {} : { programmingLanguage: languages }),
    ...(license === undefined ? {} : { license }),
    author: { '@id': personId(site) },
  }
}

function structuredData(content: SiteContent): JsonObject {
  const { site } = content
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': websiteId(site),
        name: site.name,
        url: site.url,
        description: site.description,
        inLanguage: content.locale.htmlLang,
      },
      {
        '@type': 'Person',
        '@id': personId(site),
        name: site.name,
        alternateName: site.handle,
        url: site.url,
        jobTitle: site.role,
        // schema.org 的 email 是 Text（信箱地址）；Google 結構化資料文件的範例寫不加 mailto: 的地址，這裡照做。
        email: site.email,
        sameAs: site.profiles.map((profile) => profile.href),
      },
      ...content.featuredProjects.map((project) => softwareSourceCode(project, site)),
    ],
  }
}

function imageTags(site: Site): readonly string[] {
  const image = site.ogImage
  if (image === undefined) {
    return []
  }
  return [
    metaProperty('og:image', toAbsoluteUrl(site.url, image.src)),
    metaProperty('og:image:width', String(image.width)),
    metaProperty('og:image:height', String(image.height)),
    metaProperty('og:image:alt', image.alt),
  ]
}

function twitterTags(content: SiteContent): readonly string[] {
  const { site } = content
  const image = site.ogImage
  const title = pageTitle(content)
  if (image === undefined) {
    return [
      metaName('twitter:card', 'summary'),
      metaName('twitter:title', title),
      metaName('twitter:description', site.description),
    ]
  }
  return [
    metaName('twitter:card', 'summary_large_image'),
    metaName('twitter:title', title),
    metaName('twitter:description', site.description),
    metaName('twitter:image', toAbsoluteUrl(site.url, image.src)),
  ]
}

function joinTags(tags: readonly string[]): string {
  return tags.join('\n')
}

/**
 * 回傳首頁 `<head>` 的 HTML 字串：每個標籤一行，行與行以 `\n` 分隔。
 * 包含 canonical、Open Graph、Twitter 與 JSON-LD。
 */
export function renderHead(content: SiteContent): string {
  const { site } = content
  const title = pageTitle(content)
  const tags: readonly string[] = [
    `<title>${escapeHtml(title)}</title>`,
    metaName('description', site.description),
    // 尚未公開的語言頁（locales.ts 的 published 為 false）不讓搜尋引擎索引，也不列入 sitemap（astro.config.ts）。
    ...(content.locale.published ? [] : [metaName('robots', 'noindex')]),
    `<link rel="canonical" href="${escapeHtml(site.url)}">`,
    metaName('author', site.name),
    metaName('theme-color', THEME_COLOR),
    metaName('color-scheme', 'dark'),
    metaProperty('og:type', 'website'),
    metaProperty('og:site_name', site.name),
    metaProperty('og:title', title),
    metaProperty('og:description', site.description),
    metaProperty('og:url', site.url),
    metaProperty('og:locale', content.locale.ogLocale),
    ...imageTags(site),
    ...twitterTags(content),
    `<script type="application/ld+json">${serializeJsonForScript(structuredData(content))}</script>`,
  ]
  return joinTags(tags)
}

/**
 * 回傳不應被索引的頁面（例如 404）的 `<head>` HTML 字串，格式同 `renderHead()`。
 * `content` 目前只用來保持與 `renderHead()` 相同的呼叫方式；標題由頁面以該語言的文字傳入。
 * 只輸出標題、`noindex` 與顏色相關標籤；不輸出 canonical、分享標籤與 JSON-LD，
 * 避免搜尋引擎把該頁視為首頁的副本。
 */
export function renderNoindexHead(_content: SiteContent, title: string): string {
  return joinTags([
    `<title>${escapeHtml(title)}</title>`,
    metaName('robots', 'noindex'),
    metaName('theme-color', THEME_COLOR),
    metaName('color-scheme', 'dark'),
  ])
}
