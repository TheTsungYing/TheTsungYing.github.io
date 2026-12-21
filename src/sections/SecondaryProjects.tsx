import type { ReactNode } from 'react'
import type { ProjectSlug } from '../data'
import type { SiteContent } from '../data/content'
import { ProjectLinks } from '../components/ProjectLinks'
import { SectionPath } from '../components/SectionPath'
import { SplitText } from '../components/SplitText'
import { TagList } from '../components/TagList'
import { projectAnchorId } from '../lib/anchors'
import { container, displayTitle, heading3, metaText } from '../styles/classes'
import { pixelText } from '../styles/pixelFont'
import './secondary.css'

/** 其他專案的細線圖示，畫法與主要專案列的 ProjectMark 相同。 */
const sideMarks: Partial<Record<ProjectSlug, ReactNode>> = {
  'fastapi-notebook': (
    <>
      <rect x="17" y="7" width="38" height="50" rx="5" />
      <path d="M25 7v50" strokeOpacity=".65" />
      <path d="M12 15h9m-9 11h9m-9 11h9m-9 11h9" />
      <path d="m35 20-5 5 5 5m10-10 5 5-5 5m-3-12-4 8h5l-4 8" />
      <path d="M31 41h18m-18 7h11" strokeDasharray="2 3" strokeOpacity=".65" />
    </>
  ),
}

function SideMark({ slug }: { readonly slug: string }) {
  return (
    <svg
      className="side-mark"
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {sideMarks[slug as ProjectSlug] ?? <path d="M14 12H50V52H14ZM22 23H42M22 32H42M22 41H36" />}
    </svg>
  )
}

export function SecondaryProjects({ content }: { readonly content: SiteContent }) {
  const { site, secondaryProjects, locale } = content
  const { projectLabels, sectionTitles, phrasing } = content.labels
  const words = new Intl.Segmenter(locale.htmlLang, { granularity: 'word' })
  return (
    <section id="more" className="pt-12" aria-labelledby="more-title">
      <div className={container}>
        <h2 id="more-title" className={displayTitle} aria-label={sectionTitles.more} data-reveal="" data-reveal-item="">
          <SectionPath path={site.sectionPaths.more} />
          <SplitText text={pixelText(sectionTitles.more)} lang={locale.htmlLang} />
        </h2>
        <ul className="mt-6">
          {secondaryProjects.map((project) => (
            <li
              key={project.slug}
              id={projectAnchorId(project.slug)}
              className="side-project"
              data-reveal="pen"
            >
              <SideMark slug={project.slug} />
              <div className="side-heading">
                <h3 className={heading3}>{project.name}</h3>
                <ProjectLinks project={project} phrasing={phrasing} className="side-links" />
              </div>
              <div className="side-description">
                {!project.summary.startsWith(project.stage) && (
                  <p className={`${metaText} font-mono`}>{project.stage}</p>
                )}
                <p className="text-balance text-muted">
                  {Array.from(words.segment(project.summary), ({ index, segment }) =>
                    /\p{Script=Han}{2}/u.test(segment) ? (
                      <span key={index} className="whitespace-nowrap">
                        {segment}
                      </span>
                    ) : (
                      segment
                    ),
                  )}
                </p>
                <TagList
                  items={project.stack}
                  label={phrasing.projectStack(project.name, projectLabels.stack)}
                  className="side-stack"
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
