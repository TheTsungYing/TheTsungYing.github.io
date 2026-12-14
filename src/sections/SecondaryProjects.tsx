import { ProjectLinks } from '../components/ProjectLinks'
import { TagList } from '../components/TagList'
import { projectAnchorId, secondaryProjects } from '../data'
import { card, container, heading2, heading3, metaText, section } from '../styles/classes'

export function SecondaryProjects() {
  return (
    <section id="more" className={section} aria-labelledby="more-title">
      <div className={container}>
        <h2 id="more-title" className={`mb-3 ${heading2}`}>
          其他專案
        </h2>
        {secondaryProjects.length > 0 && (
          <ul className="mb-4 grid gap-6">
            {secondaryProjects.map((project) => (
              <li key={project.slug} id={projectAnchorId(project.slug)} className={card}>
                <h3 className={`mb-1 ${heading3}`}>{project.name}</h3>
                <p className={`mb-2 ${metaText}`}>{project.stage}</p>
                <p className="mb-4">{project.summary}</p>
                <TagList items={project.stack} label={`${project.name} 使用技術`} className="mb-4" />
                <ProjectLinks project={project} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
