import type { Localized, NavLabels } from '../content'
import type * as zh from '../labels'

/**
 * 英文頁的區塊標題、小節標題、欄位標籤與組字用的連接詞與標點，鍵與 src/data/labels.ts 相同。
 * 區塊大標題使用像素字，只用 ASCII 字元。
 */

export const sectionTitles = {
  capabilities: 'My role',
  more: 'More projects',
} as const satisfies Localized<typeof zh.sectionTitles>

export const projectLabels = {
  decisions: 'Decisions I made',
  source: 'Source',
  facts: 'Verifiable facts',
  caveats: 'Scope and limits',
  credits: 'Built on',
  stack: 'Tech used',
  links: 'Links',
  license: 'License',
  other: 'Also',
} as const satisfies Localized<typeof zh.projectLabels>

export const capabilityLabels = {
  evidence: 'Seen in',
} as const satisfies Localized<typeof zh.capabilityLabels>

export const buildInfoLabels = {
  updated: 'Last updated',
  viewCommit: 'View commit {commit} on GitHub',
} as const satisfies Localized<typeof zh.buildInfoLabels>

export const contactLabels = {
  nav: 'Contact',
  title: 'Contact',
  email: 'Email',
  mailTo: 'Email {name}',
} as const satisfies Localized<typeof zh.contactLabels>

export const headerLabels = {
  skipToContent: 'Skip to main content',
  nav: 'Page sections',
  languages: 'Language',
} as const satisfies Localized<typeof zh.headerLabels>

export const footerLabels = {
  profiles: 'My profiles',
  source: 'Source code for this site',
  backToTop: 'Back to top',
} as const satisfies Localized<typeof zh.footerLabels>

export const techLabels = {
  title: 'Tech used in the projects',
  note: 'Sorted by how many projects use each one. The list describes the projects, not my skill level.',
} as const satisfies Localized<typeof zh.techLabels>

export const heroLabels = {
  ghostAlt: 'A white ghost waving hello',
} as const satisfies Localized<typeof zh.heroLabels>

export const phrasing = {
  ownedLink: (owner: string, label: string) => `${owner}'s ${label}`,
  projectLinks: (name: string) => `Links for ${name}`,
  decisionSource: (title: string, source: string) => `${source} for "${title}"`,
  projectStack: (name: string, label: string) => `${label} in ${name}`,
  sampleLink: (label: string, title: string) => `${label} (${title})`,
  parenthetical: (text: string) => ` (${text})`,
  colon: ': ',
  listSeparator: ', ',
  tagSeparator: ', ',
  pillarSeparator: ' / ',
  titleSeparator: ' | ',
  /** 英文在逗號加空白之後換行，空白留在前一個子句。 */
  clauseBreak: /(?<=, )/u,
} as const satisfies Localized<typeof zh.phrasing>

/** 頁首導覽列的短標籤：一列要放四個連結與一個 44px 圖示，320px 寬時仍不換行。 */
export const navLabels = {
  projects: 'Projects',
  approach: 'Workflow',
  capabilities: 'Role',
} as const satisfies NavLabels
