import { ProjectAnchor } from '../components/ProjectAnchor'
import { capabilities, findProject, projectAnchorId, projects, techIndex } from '../data'
import type { Project } from '../data'
import { container, heading2, inlineList, metaText, section } from '../styles/classes'
import { CapabilityIcon, ProjectArt } from './CapabilityArt'
import './capabilities.css'

const evidenceSlugs = new Set<string>(capabilities.flatMap((work) => work.evidence))
const evidence = projects.filter(({ slug }) => evidenceSlugs.has(slug))
const techProjects = projects.filter((project) => project.stack.length > 0)
const workId = (id: string) => `cap-work-${id}`
const techId = (index: number) => `cap-tech-${index}`
const choiceId = (project: Project, compact = false) =>
  `cap-${compact ? 'stack' : 'proof'}-${project.slug}`

function ProjectChoice({ project, compact = false }: { project: Project; compact?: boolean }) {
  const { name, slug } = project
  const related = compact
    ? techIndex.flatMap((tech, i) => (tech.projects.includes(project) ? [techId(i)] : []))
    : capabilities
        .filter((work) => work.evidence.some((id) => id === slug))
        .map(({ id }) => workId(id))
  const id = choiceId(project, compact)
  return (
    <div className="cap-project" data-slug={slug}>
      <button
        type="button"
        id={id}
        data-slug={slug}
        aria-describedby={[...related, ...(compact ? [] : [`${id}-copy`])].join(' ')}
      >
        {!compact && <span className="cap-port" aria-hidden="true" />}
        <ProjectArt slug={slug} compact={compact} />
        <span>{name}</span>
      </button>
      <a href={`#${projectAnchorId(slug)}`} aria-label={name} title={name}>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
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

// 兩側各自等分高度，SVG 與格線共用百分比座標，文字換行也能對準連接點。
function Connections() {
  return (
    <svg className="cap-wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        {evidence.map(({ slug }) => (
          <linearGradient
            id={`cap-wire-${slug}`}
            key={slug}
            data-slug={slug}
            gradientUnits="userSpaceOnUse"
            x2="100"
          >
            <stop stopColor="var(--color-cap-gold)" />
            <stop offset="1" stopColor="var(--cap-project)" />
          </linearGradient>
        ))}
      </defs>
      {capabilities.map((work, i) => {
        const y = ((i + 0.5) * 100) / capabilities.length
        return work.evidence.map((slug) => {
          const j = evidence.findIndex((project) => project.slug === slug)
          const end = ((j + 0.5) * 100) / evidence.length
          const curve = `M0 ${y}C48 ${y} 52 ${end} 100 ${end}`
          return (
            <g
              key={slug}
              data-from={workId(work.id)}
              data-to={choiceId(evidence[j])}
              data-slug={slug}
              stroke={`url(#cap-wire-${slug})`}
            >
              <path d={curve} />
              <path d={curve} className="cap-pulse" pathLength="100" />
            </g>
          )
        })
      })}
    </svg>
  )
}

function WorkMap() {
  return (
    <div className="cap-map" data-explorer="">
      <div className="flex items-center justify-between">
        <h2 id="capabilities-title" className={heading2}>
          我負責的工作
        </h2>
        <span className="cap-label cap-enhanced">佐證專案</span>
      </div>
      <div className="cap-circuit cap-enhanced">
        <div className="cap-jobs">
          {capabilities.map((work) => (
            <button
              key={work.id}
              type="button"
              id={workId(work.id)}
              data-initial={work.id === 'verification-gates' || undefined}
              aria-describedby={[
                `${workId(work.id)}-copy`,
                ...work.evidence.map((slug) => choiceId(findProject(slug))),
              ].join(' ')}
            >
              <CapabilityIcon id={work.id} />
              <span>{work.title}</span>
              <span className="cap-port" aria-hidden="true" />
            </button>
          ))}
        </div>
        <Connections />
        <div className="cap-projects">
          {evidence.map((project) => (
            <ProjectChoice key={project.slug} project={project} />
          ))}
        </div>
      </div>
      <div className="cap-notes grid gap-6">
        {capabilities.map((work) => (
          <div key={work.id} data-note={workId(work.id)}>
            <h3>{work.title}</h3>
            <p id={`${workId(work.id)}-copy`}>{work.description}</p>
            <div className="cap-static">
              <p className={metaText} id={`capability-${work.id}-evidence`}>
                佐證專案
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
    <details className="cap-tools mt-6 border-t border-line" data-explorer="">
      <summary>
        <h3 className="flex min-h-16 items-center justify-between text-lg font-semibold">
          專案使用的技術
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            stroke="currentColor"
            strokeWidth="1.6"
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
                aria-describedby={tech.projects.map((p) => choiceId(p, true)).join(' ')}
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
    <section id="capabilities" className={section} aria-labelledby="capabilities-title">
      <div className={container}>
        <WorkMap />
        {techIndex.length > 0 && <Technologies />}
      </div>
    </section>
  )
}
