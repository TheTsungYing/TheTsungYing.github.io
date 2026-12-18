import { ProjectAnchor } from '../components/ProjectAnchor'
import { ProjectMark } from '../components/ProjectMark'
import { SectionPath } from '../components/SectionPath'
import { SplitText } from '../components/SplitText'
import { capabilities, findProject, projectAnchorId, projects, site, techIndex } from '../data'
import type { Project } from '../data'
import { capabilityLabels, sectionTitles } from '../data/labels'
import { container, displayTitle, inlineList, metaText, section } from '../styles/classes'
import { pixelText } from '../styles/pixelFont'
import { CapabilityIcon } from './CapabilityArt'
import './capabilities.css'

const evidenceSlugs = new Set<string>(capabilities.flatMap((work) => work.evidence))
const evidence = projects.filter(({ slug }) => evidenceSlugs.has(slug))
const techProjects = projects.filter((project) => project.stack.length > 0)
const workId = (id: string) => `cap-work-${id}`
const techId = (index: number) => `cap-tech-${index}`
const choiceId = (project: Project, compact = false) =>
  `cap-${compact ? 'stack' : 'proof'}-${project.slug}`
const nameId = (id: string) => `${id}-name`

// 兩側各自等分高度，SVG 與格線共用百分比座標，文字換行也能對準連接點。
const wires = capabilities.flatMap((work, i) => {
  const start = ((i + 0.5) * 100) / capabilities.length
  return work.evidence.map((slug) => {
    const j = evidence.findIndex((project) => project.slug === slug)
    const end = ((j + 0.5) * 100) / evidence.length
    return {
      key: `${work.id}-${slug}`,
      from: workId(work.id),
      to: choiceId(evidence[j]),
      d: `M0 ${start}C48 ${start} 52 ${end} 100 ${end}`,
    }
  })
})

function Thumbnail({ project }: { readonly project: Project }) {
  const image = project.thumbnail
  return (
    <span className="cap-thumb">
      {image ? (
        <img
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <ProjectMark slug={project.slug} />
      )}
    </span>
  )
}

function ProjectChoice({
  project,
  compact = false,
}: {
  readonly project: Project
  readonly compact?: boolean
}) {
  const { name, slug } = project
  const related = compact
    ? techIndex.flatMap((tech, i) => (tech.projects.includes(project) ? [techId(i)] : []))
    : capabilities
        .filter((work) => work.evidence.some((id) => id === slug))
        .map(({ id }) => workId(id))
  const id = choiceId(project, compact)
  return (
    <div className="cap-project" data-reveal-item="">
      <button
        type="button"
        id={id}
        data-links={related.join(' ')}
        aria-describedby={
          compact ? related.join(' ') : [...related.map(nameId), `${id}-copy`].join(' ')
        }
      >
        {!compact && <span className="cap-port" aria-hidden="true" />}
        <span id={nameId(id)} className="cap-name">
          {name}
        </span>
        {compact ? <ProjectMark slug={slug} /> : <Thumbnail project={project} />}
      </button>
      <a href={`#${projectAnchorId(slug)}`} aria-label={name} title={name}>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 16 16 4M5 4h11v11" />
        </svg>
      </a>
    </div>
  )
}

/** 全部連線常駐顯示；選取時以上層的強調色連線疊在原線上。 */
function Connections() {
  return (
    <svg
      className="cap-wires"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-reveal-item=""
    >
      <g className="cap-base">
        {wires.map(({ key, d }) => (
          <path key={key} d={d} />
        ))}
      </g>
      <g className="cap-traces">
        {wires.map(({ key, d, from, to }) => (
          <path key={key} d={d} data-from={from} data-to={to} pathLength="100" />
        ))}
      </g>
    </svg>
  )
}

function WorkMap() {
  return (
    <div className="cap-map" data-explorer="">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2" data-reveal-item="">
        <h2 id="capabilities-title" className={displayTitle} aria-label={sectionTitles.capabilities}>
          <SectionPath path={site.sectionPaths.capabilities} />
          <SplitText text={pixelText(sectionTitles.capabilities)} />
        </h2>
        <span className="cap-label cap-enhanced ml-auto">{capabilityLabels.evidence}</span>
      </div>
      <div className="cap-circuit cap-enhanced" data-reveal="">
        <div className="cap-jobs">
          {capabilities.map((work) => {
            const id = workId(work.id)
            const linked = work.evidence.map((slug) => choiceId(findProject(slug)))
            return (
              <button
                key={work.id}
                type="button"
                id={id}
                data-initial={work.id === 'verification-gates' || undefined}
                data-reveal-item=""
                data-links={linked.join(' ')}
                aria-describedby={[`${id}-copy`, ...linked.map(nameId)].join(' ')}
              >
                <CapabilityIcon id={work.id} />
                <span id={nameId(id)}>{work.title}</span>
                <span className="cap-port" aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <Connections />
        <div className="cap-projects">
          {evidence.map((project) => (
            <ProjectChoice key={project.slug} project={project} />
          ))}
        </div>
      </div>
      <div className="cap-notes grid gap-6" data-reveal="" data-reveal-item="">
        {capabilities.map((work) => (
          <div key={work.id} data-note={workId(work.id)}>
            <h3>{work.title}</h3>
            <p id={`${workId(work.id)}-copy`}>{work.description}</p>
            <div className="cap-static">
              <p className="cap-label-text" id={`capability-${work.id}-evidence`}>
                {capabilityLabels.evidence}
              </p>
              <ul className={inlineList} aria-labelledby={`capability-${work.id}-evidence`}>
                {work.evidence.map((slug) => (
                  <li key={slug}>
                    <ProjectAnchor project={findProject(slug)} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
        {evidence.map((project) => (
          <div className="cap-enhanced" key={project.slug} data-note={choiceId(project)}>
            <h3>{project.name}</h3>
            <p id={`${choiceId(project)}-copy`}>{project.tagline}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function Technologies() {
  return (
    <details
      className="cap-tools mt-6 border-t border-line"
      data-explorer=""
      data-reveal=""
      data-reveal-item=""
    >
      <summary>
        <h3 className="flex min-h-16 items-center justify-between text-lg font-semibold">
          專案使用的技術
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 10h14M10 3v14" />
          </svg>
        </h3>
      </summary>
      <p className={metaText}>依使用的專案數量排列，描述專案內容，不代表個人熟練程度。</p>
      <div className="cap-finder mt-4">
        <ul className="cap-tags">
          {techIndex.map((tech, i) => (
            <li key={tech.name}>
              <button
                type="button"
                className="cap-enhanced"
                id={techId(i)}
                data-links={tech.projects.map((p) => choiceId(p, true)).join(' ')}
                aria-describedby={tech.projects.map((p) => nameId(choiceId(p, true))).join(' ')}
              >
                {tech.name}
              </button>
              <div className="cap-static my-3">
                <strong>{tech.name}</strong>
                <ul className={inlineList}>
                  {tech.projects.map((p) => (
                    <li key={p.slug}>
                      <ProjectAnchor project={p} />
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
        <div className="cap-enhanced">
          {techProjects.map((p) => (
            <ProjectChoice key={p.slug} project={p} compact />
          ))}
        </div>
      </div>
    </details>
  )
}

export function Capabilities() {
  return (
    <section
      id="capabilities"
      className={section}
      aria-labelledby="capabilities-title"
      data-reveal="pen"
    >
      <div className={container}>
        <WorkMap />
        {techIndex.length > 0 && <Technologies />}
      </div>
    </section>
  )
}
