import type { ReactNode } from 'react'
import { ProjectMark } from './ProjectMark'
import { SplitText } from './SplitText'
import type { Project, ProjectSlug } from '../data'
import type { SiteContent } from '../data/content'
import type { Pillar } from '../data/types'
import { projectAnchorId } from '../lib/anchors'
import { bulletList, heading4, metaText } from '../styles/classes'
import { ExternalLink } from './ExternalLink'
import { ProjectLinks } from './ProjectLinks'
import type { ProjectStatus, StatusDate } from '../sections/projects/status'

interface ProjectCardProps {
  readonly project: Project
  /** 「我在意的三件事」（`content.pillars`），列出專案對應的項目名稱。 */
  readonly pillars: readonly Pillar[]
  /** 主要專案的介面文字（`content.exhibits.collection`）。 */
  readonly collection: SiteContent['exhibits']['collection']
  /** 狀態列的文字（`content.exhibits.statusCopy`）。 */
  readonly statusCopy: SiteContent['exhibits']['statusCopy']
  /** 小節標題與欄位標籤（`content.labels.projectLabels`）。 */
  readonly labels: SiteContent['labels']['projectLabels']
  /** 組字用的連接詞與標點（`content.labels.phrasing`）。 */
  readonly phrasing: SiteContent['labels']['phrasing']
  /** 頁面語言的 BCP 47 標籤（`content.locale.htmlLang`），供標題分字使用。 */
  readonly lang: string
  /** 建置時向 GitHub 取得的狀態；沒有時狀態列只有目前階段。 */
  readonly status?: ProjectStatus
  /** 專案的實際展示，放在摘要之後。 */
  readonly children?: ReactNode
}

/**
 * 每個主要專案的版面，配合展示的形狀安排：路線圖橫跨整欄、立體模型像工程圖紙、
 * 倒數錶盤像一組儀表、水族箱的影片像一扇窗。名稱、標語與狀態列一律在卡片最上方。對應的格線定義在 projects.css。
 */
const layouts: Partial<Record<ProjectSlug, string>> = {
  annealbridge: 'atlas',
  'ai-cad-workshop': 'sheet',
  'claude-cache-bar': 'gauge',
  bettabyte: 'window',
}

/**
 * 專案旁的幽靈點綴，站在第一則決定的標題右側（樣式在 projects.css 的 `.case-ghost`）。
 * 裝飾用，替代文字留空；可以點或戳（data-poke），有滑鼠時跟其他幽靈一樣漂浮與轉身（data-ghost）。
 */
const companions: Partial<Record<ProjectSlug, { src: string; width: number; height: number }>> = {
  'ai-cad-workshop': { src: '/images/ghost-cad.webp', width: 560, height: 614 },
}

/** 狀態列的日期：機器可讀的日期放 `datetime`，畫面上的寫法依語言（`statusCopy.date`）。 */
function StatusTime({ date, copy }: { readonly date: StatusDate; readonly copy: ProjectCardProps['statusCopy'] }) {
  return <time dateTime={date.datetime}>{copy.date(date.month, date.day, date.year)}</time>
}

const subsectionClass = '[&>:last-child]:mb-0'
const subheadingClass = `mb-3 ${heading4}`

/** 主要專案的完整內容，不需展開就能看到展示。卡片標題為 h3，小節標題為 h4。 */
export function ProjectCard({
  project,
  pillars,
  collection,
  statusCopy,
  labels,
  phrasing,
  lang,
  status,
  children,
}: ProjectCardProps) {
  const anchorId = projectAnchorId(project.slug)
  const headingId = `${anchorId}-title`
  const layout = layouts[project.slug as ProjectSlug] ?? 'atlas'
  const pillarTitles = project.pillars.flatMap((id) => {
    const pillar = pillars.find((candidate) => candidate.id === id)
    return pillar === undefined ? [] : [pillar.title]
  })
  const credits = project.credits ?? []
  const repo = project.links.find((item) => item.kind === 'repo')
  const [lead, ...extra] = project.decisions
  const companion = companions[project.slug as ProjectSlug]
  const install = project.install

  return (
    <article
      id={anchorId}
      aria-labelledby={headingId}
      data-project={project.slug}
      className={`case case-${layout}`}
      data-reveal="pen"
    >
      <header className="case-head">
        <h3 id={headingId} className="case-name" aria-label={project.name}>
          <ProjectMark slug={project.slug} />
          <SplitText text={project.name} lang={lang} />
        </h3>
        <p className="case-tagline">{project.tagline}</p>
        <div className="case-status">
          <p>{project.stage}</p>
          {status !== undefined && (
            <ul aria-label={statusCopy.label}>
              {status.checks !== undefined && (
                <li className="case-status-check" data-checks={status.checks}>
                  {status.checks === 'passed' ? statusCopy.passed : statusCopy.failed}
                </li>
              )}
              {status.updated !== undefined && (
                <li>
                  {statusCopy.updated} <StatusTime date={status.updated} copy={statusCopy} />
                </li>
              )}
              {status.released !== undefined && (
                <li>
                  {statusCopy.released} <StatusTime date={status.released} copy={statusCopy} />
                </li>
              )}
            </ul>
          )}
        </div>
      </header>
      <div className="case-intro">
        <p className="case-summary">{project.summary}</p>
        {project.stack.length > 0 && (
          <div className="case-stack">
            {/* 清單的無障礙名稱已包含這個標籤，不重複朗讀。 */}
            <span aria-hidden="true">{labels.stack}</span>
            <ul aria-label={phrasing.projectStack(project.name, labels.stack)}>
              {project.stack.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {children}

      {lead !== undefined && (
        <section className="decisions">
          <h4>{labels.decisions}</h4>
          <div className="decision-lead">
            <p className={`decision-title text-balance${companion ? ' has-ghost' : ''}`}>
              {lead.title}
              {companion && (
                <img
                  className="case-ghost"
                  src={companion.src}
                  width={companion.width}
                  height={companion.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  data-ghost=""
                  data-poke="hop"
                />
              )}
            </p>
            <p>{lead.detail}</p>
            {lead.source && (
              <ExternalLink href={lead.source} label={phrasing.decisionSource(lead.title, labels.source)}>
                {labels.source}
              </ExternalLink>
            )}
          </div>
          {extra.length > 0 && (
            <ul>
              {extra.map((decision) => (
                <li key={decision.id}>
                  <details className="decision-extra">
                    <summary>{decision.title}</summary>
                    <p>{decision.detail}</p>
                    {decision.source && (
                      <ExternalLink href={decision.source} label={phrasing.decisionSource(decision.title, labels.source)}>
                        {labels.source}
                      </ExternalLink>
                    )}
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="case-more">
        {project.image !== undefined && (
          <figure className="mb-4">
            <img
              src={project.image.src}
              alt={project.image.alt}
              width={project.image.width}
              height={project.image.height}
              loading="lazy"
              decoding="async"
            />
            {project.image.caption !== undefined && (
              <figcaption className={`mt-2 ${metaText}`}>{project.image.caption}</figcaption>
            )}
          </figure>
        )}
        <details className="case-details">
          <summary>
            {collection.detail}
            <span className="plus-mark" aria-hidden="true" />
          </summary>
          <div className="case-body">
            {/*
             * 單行安裝指令放在展開後的內容裡，收合時卡片高度不變。指令是可選取的文字；
             * 複製按鈕預設隱藏，瀏覽器端確認剪貼簿可用後才顯示（install.ts）。
             */}
            {install !== undefined && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>{collection.install}</h4>
                <p className={`mb-2 ${metaText}`}>{install.label}</p>
                <div className="install" data-install="">
                  <code>{install.command}</code>
                  <button
                    type="button"
                    aria-label={collection.copyLabel(project.name)}
                    data-copied={collection.copied}
                    data-failed={collection.copyFailed}
                    hidden
                  >
                    {collection.copy}
                  </button>
                  <span className="sr-only" role="status" />
                </div>
              </section>
            )}
            {project.facts.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>{labels.facts}</h4>
                <ul className={bulletList}>
                  {project.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </section>
            )}

            {project.caveats.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>{labels.caveats}</h4>
                <ul className={bulletList}>
                  {project.caveats.map((caveat) => (
                    <li key={caveat}>{caveat}</li>
                  ))}
                </ul>
              </section>
            )}

            {credits.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>{labels.credits}</h4>
                <ul className={bulletList}>
                  {credits.map((credit) => (
                    <li key={credit.href}>
                      <ExternalLink href={credit.href}>{credit.label}</ExternalLink>
                      {phrasing.colon}
                      {credit.note}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {project.links.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>{labels.links}</h4>
                <ProjectLinks project={project} phrasing={phrasing} />
              </section>
            )}

            {project.license !== undefined && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>{labels.license}</h4>
                <p>{project.license}</p>
              </section>
            )}
            {pillarTitles.length > 0 && <p className={metaText}>{collection.cares}{pillarTitles.join(phrasing.pillarSeparator)}</p>}
          </div>
        </details>
        {repo && (
          <p className="case-actions">
            <ExternalLink href={repo.href} label={phrasing.ownedLink(project.name, repo.label)}>
              {repo.label} <span aria-hidden="true">↗</span>
            </ExternalLink>
          </p>
        )}
      </div>
    </article>
  )
}
