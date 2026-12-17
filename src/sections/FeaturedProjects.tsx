import { collection } from '../data/exhibits'
import { ProjectCard } from '../components/ProjectCard'
import { SectionPath } from '../components/SectionPath'
import { SplitText } from '../components/SplitText'
import { featuredProjects, site } from '../data'
import { displayTitle } from '../styles/classes'
import { pixelText } from '../styles/pixelFont'
import { Pillars } from './Pillars'
import { Exhibit } from './projects/Exhibit'
import './projects/projects.css'

export function FeaturedProjects() {
  return (
    <section id="projects" aria-labelledby="projects-title" className="border-b border-line" data-reveal="">
      <div className="mx-auto grid w-full min-w-0 grid-cols-[1fr_auto]">
        <h2
          id="projects-title"
          aria-label={collection.title}
          className={`col-start-1 row-start-1 self-start ${displayTitle}`}
          data-reveal-item=""
        >
          <SectionPath path={site.sectionPaths.projects} />
          <SplitText text={pixelText(collection.title)} />
        </h2>
        <Pillars />
        <div className="project-list col-span-full min-w-0">
          {featuredProjects.map((project) => (
            <ProjectCard key={project.slug} project={project}>
              <Exhibit project={project} />
            </ProjectCard>
          ))}
        </div>
      </div>
    </section>
  )
}
