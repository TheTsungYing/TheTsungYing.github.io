import { ProjectAnchor } from '../components/ProjectAnchor'
import { pillars, projectsByPillar } from '../data'
import { card, container, heading2, heading3, inlineList, metaText, section } from '../styles/classes'

export function Pillars() {
  return (
    <section className={section} aria-labelledby="pillars-title">
      <div className={container}>
        <h2 id="pillars-title" className={`mb-3 ${heading2}`}>
          工作重點
        </h2>
        <ul className="mb-4 grid gap-6 md:grid-cols-3">
          {pillars.map((pillar) => {
            const related = projectsByPillar(pillar.id)
            return (
              <li key={pillar.id} className={card}>
                <h3 className={`mb-3 ${heading3}`}>{pillar.title}</h3>
                <p className="mb-4">{pillar.description}</p>
                {related.length > 0 && (
                  <>
                    <p className={`mb-2 ${metaText}`} id={`pillar-${pillar.id}-projects`}>
                      相關專案
                    </p>
                    <ul className={inlineList} aria-labelledby={`pillar-${pillar.id}-projects`}>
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
      </div>
    </section>
  )
}
