import type { Project } from '../data'
import type { SiteContent } from '../data/content'
import { inlineList } from '../styles/classes'
import { ExternalLink } from './ExternalLink'

interface ProjectLinksProps {
  readonly project: Project
  /** 組字用的連接詞（`content.labels.phrasing`），組成清單與連結的無障礙名稱。 */
  readonly phrasing: SiteContent['labels']['phrasing']
  /** 外距等由呼叫端決定的 class。 */
  readonly className?: string
}

/** 專案的對外連結清單，連結名稱附上專案名稱以便獨立理解。 */
export function ProjectLinks({ project, phrasing, className }: ProjectLinksProps) {
  if (project.links.length === 0) {
    return null
  }
  return (
    <ul
      className={className === undefined ? inlineList : `${inlineList} ${className}`}
      aria-label={phrasing.projectLinks(project.name)}
    >
      {project.links.map((item) => (
        <li key={item.href}>
          <ExternalLink href={item.href} label={phrasing.ownedLink(project.name, item.label)}>
            {item.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  )
}
