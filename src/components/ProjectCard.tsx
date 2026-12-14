import { pillars, projectAnchorId } from '../data'
import type { Project } from '../data'
import { bulletList, card, heading3, heading4, metaText } from '../styles/classes'
import { ExternalLink } from './ExternalLink'
import { ProjectLinks } from './ProjectLinks'
import { TagList } from './TagList'

interface ProjectCardProps {
  readonly project: Project
}

const subsectionClass = 'mt-6 [&>:last-child]:mb-0'
const subheadingClass = `mb-3 ${heading4}`

/** 主要專案的完整卡片。卡片標題為 h3，小節標題為 h4。 */
export function ProjectCard({ project }: ProjectCardProps) {
  const anchorId = projectAnchorId(project.slug)
  const headingId = `${anchorId}-title`
  const pillarTitles = project.pillars.flatMap((id) => {
    const pillar = pillars.find((candidate) => candidate.id === id)
    return pillar === undefined ? [] : [pillar.title]
  })
  const credits = project.credits ?? []

  return (
    <article id={anchorId} className={card} aria-labelledby={headingId}>
      <header className="mb-4">
        <h3 id={headingId} className={`mb-1 ${heading3}`}>
          {project.name}
        </h3>
        <p className="mb-1">{project.tagline}</p>
        <p className={metaText}>{project.stage}</p>
      </header>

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

      <p className="mb-4">{project.summary}</p>

      {pillarTitles.length > 0 && (
        <p className="mb-4">
          <span className={metaText}>方向：</span>
          {pillarTitles.join('、')}
        </p>
      )}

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

      {project.decisions.length > 0 && (
        <section className={subsectionClass}>
          <h4 className={subheadingClass}>我做的決定</h4>
          <ul className="space-y-4">
            {project.decisions.map((decision) => (
              <li key={decision.title} className="space-y-1">
                <p className="font-bold">{decision.title}</p>
                <p>{decision.detail}</p>
                {decision.source !== undefined && (
                  <p>
                    <ExternalLink href={decision.source} label={`「${decision.title}」的出處`}>
                      出處
                    </ExternalLink>
                  </p>
                )}
              </li>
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
    </article>
  )
}
