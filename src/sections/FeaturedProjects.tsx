import { collection } from '../data/exhibits'
import { ProjectCard } from '../components/ProjectCard'
import { featuredProjects } from '../data'
import { Pillars } from './Pillars'
import { Exhibit } from './projects/Exhibit'
import { ProjectThumb } from './projects/ProjectThumb'
import './projects/projects.css'

export function FeaturedProjects() {
  return (
    <section id="projects" aria-labelledby="projects-title" className="border-b border-line">
      <div className="mx-auto grid w-full min-w-0 grid-cols-[1fr_auto]">
        <h2 id="projects-title" className="col-start-1 row-start-1 self-start font-semibold text-fg">
          {collection.title}
        </h2>
        <Pillars />
        <div className="project-list col-span-full min-w-0">
          {featuredProjects.map((project, index) => (
            <ProjectCard
              key={project.slug}
              project={project}
              thumbnail={<ProjectThumb image={project.thumbnail} />}
              defaultOpen={index === 0}
            >
              <Exhibit project={project} />
            </ProjectCard>
          ))}
        </div>
      </div>
    </section>
  )
}
