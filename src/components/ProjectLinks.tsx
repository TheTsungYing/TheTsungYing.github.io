import type { Project } from '../data'
import { inlineList } from '../styles/classes'
import { ExternalLink } from './ExternalLink'

interface ProjectLinksProps {
  readonly project: Project
  /** 外距等由呼叫端決定的 class。 */
  readonly className?: string
}

/** 專案的對外連結清單，連結名稱附上專案名稱以便獨立理解。 */
export function ProjectLinks({ project, className }: ProjectLinksProps) {
  if (project.links.length === 0) {
    return null
  }
  return (
    <ul
      className={className === undefined ? inlineList : `${inlineList} ${className}`}
      aria-label={`${project.name} 的連結`}
    >
      {project.links.map((item) => (
        <li key={item.href}>
          <ExternalLink href={item.href} label={`${project.name} 的 ${item.label}`}>
            {item.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  )
}
