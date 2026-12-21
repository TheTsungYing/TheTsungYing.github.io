import type { Project } from '../data'
import { projectAnchorId } from '../lib/anchors'
import { link } from '../styles/classes'

interface ProjectAnchorProps {
  readonly project: Project
}

/** 連到頁內專案卡片（`#project-<slug>`）的連結。 */
export function ProjectAnchor({ project }: ProjectAnchorProps) {
  return (
    <a href={`#${projectAnchorId(project.slug)}`} className={link}>
      {project.name}
    </a>
  )
}
