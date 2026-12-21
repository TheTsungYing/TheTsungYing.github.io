import { ProjectAnchor } from '../components/ProjectAnchor'
import type { SiteContent } from '../data/content'
import { inlineList, metaText } from '../styles/classes'

interface PillarsProps {
  /** 頁面語言的全部內容（`contentFor(locale)`）。 */
  readonly content: SiteContent
}

export function Pillars({ content }: PillarsProps) {
  const { collection } = content.exhibits
  return (
    <details className="focus-areas col-span-full" data-reveal-item="">
      <summary className="ml-auto w-max">{collection.focus}</summary>
      <ul className="area-list">
        {content.pillars.map((pillar) => {
          const related = content.projectsByPillar(pillar.id)
          const id = `pillar-${pillar.id}-projects`
          return (
            <li key={pillar.id}>
              <h3 className="area-name">
                <span className="area-pass" aria-hidden="true">
                  {collection.pass}
                </span>
                {pillar.title}
              </h3>
              <p>{pillar.description}</p>
              {related.length > 0 && (
                <>
                  <p className={metaText} id={id}>
                    {collection.related}
                  </p>
                  <ul className={inlineList} aria-labelledby={id}>
                    {related.map((project) => (
                      <li key={project.slug}>
                        <ProjectAnchor project={project} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </details>
  )
}
