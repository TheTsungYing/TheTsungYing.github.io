import { ExternalLink } from '../components/ExternalLink'
import type { SiteContent } from '../data/content'
import { projectAnchorId } from '../lib/anchors'
import './secondary.css'

/**
 * 其他專案：主要專案末尾的一行，依序是標籤、專案名稱、目前階段與 repo 連結；多於一個時以頓號（英文為逗號）相連。
 * 摘要與使用技術不在頁面上，見 `/llms.txt`；使用技術仍計入「專案使用的技術」。
 */
export function SecondaryProjects({ content }: { readonly content: SiteContent }) {
  const { secondaryProjects } = content
  const { projectLabels, phrasing } = content.labels
  if (secondaryProjects.length === 0) return null
  return (
    <p className="also-line" data-reveal-item="">
      {projectLabels.other}
      {phrasing.colon}
      {secondaryProjects.map((project, index) => {
        const repo = project.links.find((item) => item.kind === 'repo')
        // 英文的括號前有空白，放在不換行的範圍外，窄欄時才能在這裡換行。
        const stage = phrasing.parenthetical(project.stage)
        const gap = stage.slice(0, stage.length - stage.trimStart().length)
        return (
          <span key={project.slug} id={projectAnchorId(project.slug)}>
            {index > 0 && phrasing.listSeparator}
            <strong>{project.name}</strong>
            {gap || null}
            <span className="also-stage">{stage.trimStart()}</span>
            {repo && (
              <>
                {' '}
                <ExternalLink href={repo.href} label={phrasing.ownedLink(project.name, repo.label)}>
                  {repo.label} <span aria-hidden="true">↗</span>
                </ExternalLink>
              </>
            )}
          </span>
        )
      })}
    </p>
  )
}
