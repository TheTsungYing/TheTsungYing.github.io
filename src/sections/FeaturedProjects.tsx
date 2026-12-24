import { ProjectCard } from '../components/ProjectCard'
import { SectionPath } from '../components/SectionPath'
import { SplitText } from '../components/SplitText'
import type { SiteContent } from '../data/content'
import { displayTitle } from '../styles/classes'
import { pixelText } from '../styles/pixelFont'
import { Pillars } from './Pillars'
import { Exhibit } from './projects/Exhibit'
import type { ProjectStatuses } from './projects/status'
import { SecondaryProjects } from './SecondaryProjects'
import './projects/projects.css'

interface FeaturedProjectsProps {
  /** 頁面語言的全部內容（`contentFor(locale)`）。 */
  readonly content: SiteContent
  /** 建置時向 GitHub 取得的專案狀態；沒有時所有卡片的狀態列只有目前階段。 */
  readonly statuses?: ProjectStatuses
}

export function FeaturedProjects({ content, statuses }: FeaturedProjectsProps) {
  const { collection } = content.exhibits
  const lang = content.locale.htmlLang
  return (
    <section id="projects" aria-labelledby="projects-title" className="border-b border-line" data-reveal="">
      <div className="mx-auto grid w-full min-w-0 grid-cols-[1fr_auto]">
        <h2
          id="projects-title"
          aria-label={collection.title}
          className={`col-start-1 row-start-1 self-start ${displayTitle}`}
          data-reveal-item=""
        >
          <SectionPath content={content} section="projects" />
          <SplitText text={pixelText(collection.title)} lang={lang} />
        </h2>
        <Pillars content={content} />
        <div className="project-list col-span-full min-w-0">
          {content.featuredProjects.map((project) => (
            <ProjectCard
              key={project.slug}
              project={project}
              status={statuses?.[project.slug]}
              pillars={content.pillars}
              collection={collection}
              statusCopy={content.exhibits.statusCopy}
              labels={content.labels.projectLabels}
              phrasing={content.labels.phrasing}
              lang={lang}
            >
              <Exhibit project={project} copy={content.exhibits} phrasing={content.labels.phrasing} />
            </ProjectCard>
          ))}
        </div>
        <SecondaryProjects content={content} />
      </div>
    </section>
  )
}
