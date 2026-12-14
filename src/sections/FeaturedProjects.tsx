import { ProjectCard } from '../components/ProjectCard'
import { featuredProjects } from '../data'
import { container, heading2, section } from '../styles/classes'

export function FeaturedProjects() {
  return (
    <section id="projects" className={section} aria-labelledby="projects-title">
      <div className={container}>
        <h2 id="projects-title" className={`mb-3 ${heading2}`}>
          主要專案
        </h2>
        <div className="mb-4 grid gap-6">
          {featuredProjects.map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </div>
      </div>
    </section>
  )
}
