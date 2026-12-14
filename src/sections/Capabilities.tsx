import { ProjectAnchor } from '../components/ProjectAnchor'
import { capabilities, findProject, techIndex } from '../data'
import { card, container, heading2, heading3, inlineList, metaText, section, tag } from '../styles/classes'

export function Capabilities() {
  return (
    <section id="capabilities" className={section} aria-labelledby="capabilities-title">
      <div className={container}>
        <h2 id="capabilities-title" className={`mb-3 ${heading2}`}>
          我負責的工作
        </h2>
        <ul className="mb-4 grid gap-6 md:grid-cols-2">
          {capabilities.map((capability) => (
            <li key={capability.id} className={card}>
              <h3 className={`mb-3 ${heading3}`}>{capability.title}</h3>
              <p className="mb-4">{capability.description}</p>
              {capability.evidence.length > 0 && (
                <>
                  <p className={`mb-2 ${metaText}`} id={`capability-${capability.id}-evidence`}>
                    佐證專案
                  </p>
                  <ul className={inlineList} aria-labelledby={`capability-${capability.id}-evidence`}>
                    {capability.evidence.map((slug) => (
                      <li key={slug}>
                        <ProjectAnchor project={findProject(slug)} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ul>

        {techIndex.length > 0 && (
          <>
            <h3 className={`mb-3 ${heading3}`}>專案使用的技術</h3>
            <p className={`mb-2 ${metaText}`}>依使用的專案數量排列，描述專案內容，不代表個人熟練程度。</p>
            <dl className="mb-4">
              {techIndex.map((tech) => (
                <div
                  key={tech.name}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-2 border-t border-line py-2"
                >
                  <dt className={tag}>{tech.name}</dt>
                  <dd className="min-w-0">
                    <ul className={inlineList} aria-label={`使用 ${tech.name} 的專案`}>
                      {tech.projects.map((project) => (
                        <li key={project.slug}>
                          <ProjectAnchor project={project} />
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </section>
  )
}
