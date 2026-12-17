import { collection } from '../data/exhibits'
import { ProjectAnchor } from '../components/ProjectAnchor'
import { pillars, projectsByPillar } from '../data'
import { inlineList, metaText } from '../styles/classes'

export function Pillars() {
  return (
    <details className="focus-areas col-span-full" data-reveal-item="">
      <summary className="ml-auto w-max">{collection.focus}</summary>
      <ul className="area-list">
        {pillars.map((pillar) => {
          const related = projectsByPillar(pillar.id)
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
