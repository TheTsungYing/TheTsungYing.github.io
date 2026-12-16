import { collection } from '../data/exhibits'
import type { ReactNode } from 'react'
import { ProjectMark } from './ProjectMark'
import { pillars, projectAnchorId } from '../data'
import type { Project } from '../data'
import { bulletList, heading4, metaText } from '../styles/classes'
import { ExternalLink } from './ExternalLink'
import { ProjectLinks } from './ProjectLinks'
import { TagList } from './TagList'

interface ProjectCardProps {
  readonly project: Project
  readonly children?: ReactNode
  /** 收合時列上顯示的展示縮圖。 */
  readonly thumbnail?: ReactNode
  /** 載入時是否展開。 */
  readonly defaultOpen?: boolean
}

const subsectionClass = 'mt-6 [&>:last-child]:mb-0'
const subheadingClass = `mb-3 ${heading4}`

/** 主要專案的完整卡片。卡片標題為 h3，小節標題為 h4。 */
export function ProjectCard({
  project,
  children,
  thumbnail,
  defaultOpen = false,
}: ProjectCardProps) {
  const anchorId = projectAnchorId(project.slug)
  const headingId = `${anchorId}-title`
  const pillarTitles = project.pillars.flatMap((id) => {
    const pillar = pillars.find((candidate) => candidate.id === id)
    return pillar === undefined ? [] : [pillar.title]
  })
  const credits = project.credits ?? []

  const repo = project.links.find((item) => item.kind === 'repo')

  return (
    <article id={anchorId} aria-labelledby={headingId} data-project={project.slug}>
      <details className="project-disclosure" name="featured-projects" open={defaultOpen}>
        <summary className="scan-title">
          <h3 className="scan-open">
            <ProjectMark slug={project.slug} />
            <span id={headingId} className="scan-name">
              {project.name}
            </span>
            <span className="scan-use">{project.tagline}</span>
            {thumbnail}
            <span className="plus-mark" aria-hidden="true" />
          </h3>
        </summary>
        <div className="project-body">
          <p>{project.summary}</p>
          {children}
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

          {project.decisions.length > 0 && (
            <section className="decisions">
              <h4>我做的決定</h4>
              <ul>
                {project.decisions.map((decision, index) => {
                  const description = (
                    <>
                      <p>{decision.detail}</p>
                      {decision.source && (
                        <ExternalLink href={decision.source} label={`「${decision.title}」的出處`}>
                          出處
                        </ExternalLink>
                      )}
                    </>
                  )
                  return (
                    <li key={decision.title}>
                      {index === 0 ? (
                        <>
                          <p className="decision-title text-balance">{decision.title}</p>
                          {description}
                        </>
                      ) : (
                        <details className="decision-extra">
                          <summary>{decision.title}</summary>
                          {description}
                        </details>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          <details className="case-details">
            <summary>
              {collection.detail}
              <span className="plus-mark" aria-hidden="true" />
            </summary>
            {project.facts.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>可查證的事實</h4>
                <ul className={bulletList}>
                  {project.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </section>
            )}

            {project.caveats.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>範圍與限制</h4>
                <ul className={bulletList}>
                  {project.caveats.map((caveat) => (
                    <li key={caveat}>{caveat}</li>
                  ))}
                </ul>
              </section>
            )}

            {credits.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>建立於</h4>
                <ul className={bulletList}>
                  {credits.map((credit) => (
                    <li key={credit.href}>
                      <ExternalLink href={credit.href}>{credit.label}</ExternalLink>：{credit.note}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {project.stack.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>使用技術</h4>
                <TagList items={project.stack} label={`${project.name} 使用技術`} />
              </section>
            )}

            {project.links.length > 0 && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>連結</h4>
                <ProjectLinks project={project} />
              </section>
            )}

            {project.license !== undefined && (
              <section className={subsectionClass}>
                <h4 className={subheadingClass}>授權</h4>
                <p>{project.license}</p>
              </section>
            )}
            <p className="scan-status">{project.stage}</p>
            {pillarTitles.length > 0 && <p className={metaText}>方向：{pillarTitles.join('、')}</p>}
          </details>
          <div className="case-actions">
            <button
              type="button"
              className="collapse-card"
              hidden
              aria-label={collection.collapseLabel(project.name)}
            >
              {collection.collapse} ↑
            </button>
            {repo && (
              <ExternalLink href={repo.href} label={`${project.name} 的 ${repo.label}`}>
                {repo.label} <span aria-hidden="true">↗</span>
              </ExternalLink>
            )}
          </div>
        </div>
      </details>
    </article>
  )
}
