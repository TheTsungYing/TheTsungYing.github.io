import { ProjectLinks } from '../components/ProjectLinks'
import { TagList } from '../components/TagList'
import { projectAnchorId, secondaryProjects, site } from '../data'
import { container, heading2, heading3, metaText } from '../styles/classes'
import './secondary.css'

function Notebook() {
  return (
    <svg className="notebook" viewBox="0 0 216 170" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="note-cover" x2=".9" y2="1">
          <stop stopColor="#a1f8e8" />
          <stop offset=".55" stopColor="#40bcb8" />
          <stop offset="1" stopColor="#13627a" />
        </linearGradient>
        <linearGradient id="note-edge" x2=".2" y2="1">
          <stop stopColor="#1b818d" />
          <stop offset="1" stopColor="#092a45" />
        </linearGradient>
        <linearGradient id="note-gold" x2=".32" y2="1">
          <stop stopColor="#fff0ba" />
          <stop offset=".52" stopColor="#ffcb6d" />
          <stop offset="1" stopColor="#f38b41" />
        </linearGradient>
        <radialGradient id="note-light">
          <stop stopColor="#3dccc2" stopOpacity=".2" />
          <stop offset="1" stopColor="#3dccc2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="102" cy="87" rx="104" ry="82" fill="url(#note-light)" />
      <ellipse cx="110" cy="148" rx="66" ry="9" fill="#03060a" opacity=".6" />
      <path
        d="M55 129C-10 120 19 54 122 42S217 107 142 132"
        stroke="#609baf"
        strokeDasharray="2 5"
      />
      <g className="note-book">
        <g transform="rotate(-12 104 84)">
          <rect x="56" y="29" width="99" height="117" rx="10" fill="url(#note-edge)" />
          <rect x="57" y="22" width="96" height="119" rx="8" fill="#aaccc9" />
          <path d="M62 130h82q7 0 8-6m-90 11h82q7 0 8-6" stroke="#faffee" strokeWidth="2" />
          <path d="M75 118h15v34l-7.5-6-7.5 6z" fill="url(#note-gold)" />
          <path d="M149 40h11q4 0 4 4v12q0 4-4 4h-11" fill="url(#note-gold)" />
          <path d="M149 65h11q4 0 4 4v12q0 4-4 4h-11" fill="#77aafa" />
          <rect x="54" y="18" width="99" height="110" rx="9" fill="#0e485b" />
          <rect x="54" y="16" width="99" height="108" rx="9" fill="url(#note-cover)" />
          <path d="M55 26q0-9 9-9h78q9 0 10 8" stroke="#ddfff4" strokeWidth="2" />
          <path d="M73 18v105" stroke="#107581" strokeWidth="2" opacity=".55" />
          <path d="M75 18v105" stroke="#d5fff6" opacity=".6" />
          {[33, 51, 69, 87, 105].map((y) => (
            <g transform={`translate(62 ${y})`} key={y}>
              <circle r="4.4" fill="#123d50" />
              <path d="M0 0q-23-4-16 6" stroke="#244555" strokeWidth="6" strokeLinecap="round" />
              <path d="M0-1q-23-4-16 6" stroke="#deeceb" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          ))}
          <rect
            x="84"
            y="37"
            width="57"
            height="48"
            rx="7"
            fill="#134555"
            fillOpacity=".87"
            stroke="#bffff1"
          />
          <path
            d="m100 54-7 7 7 7m25-14 7 7-7 7"
            stroke="#acfff1"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="m117 44-14 19h9l-5 15 15-20h-9z" fill="url(#note-gold)" />
          <path
            d="M88 96h43m-43 8h24"
            stroke="#b7fff1"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity=".74"
          />
        </g>
      </g>
      <g className="note-key">
        <g transform="translate(171 103) rotate(-44)">
          <path d="M-55 0h45" stroke="#643819" strokeWidth="11" strokeLinecap="round" />
          <path d="M-54 1v9h9V2h5v5h7V1M-55-5h45v9h-45Z" fill="url(#note-gold)" />
          <circle r="15" stroke="#945226" strokeWidth="10" />
          <circle cy="-2" r="15" stroke="url(#note-gold)" strokeWidth="8" />
          <path
            d="M-54-3h37m5-11q12-11 24 0"
            stroke="#fff4cc"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      </g>
      <path
        d="m31 44 2 7 7 2-7 2-2 7-2-7-7-2 7-2zm157 30 1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z"
        fill="#ffd188"
      />
      <circle cx="25" cy="102" r="2.5" fill="#6ae0cc" />
      <circle cx="164" cy="26" r="2" fill="#a1e4f5" />
    </svg>
  )
}

export function SecondaryProjects() {
  const words = new Intl.Segmenter(site.lang, { granularity: 'word' })
  return (
    <section id="more" className="pt-12" aria-labelledby="more-title">
      <div className={container}>
        <h2 id="more-title" className={heading2}>
          其他專案
        </h2>
        <ul className="mt-6">
          {secondaryProjects.map((project) => (
            <li key={project.slug} id={projectAnchorId(project.slug)} className="side-project">
              {project.slug === 'fastapi-notebook' && <Notebook />}
              <div className="side-heading">
                <h3 className={heading3}>{project.name}</h3>
                <ProjectLinks project={project} className="side-links" />
              </div>
              <div className="side-description">
                {!project.summary.startsWith(project.stage) && (
                  <p className={metaText}>{project.stage}</p>
                )}
                <p className="text-balance text-horizon-copy">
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
                  label={`${project.name} 使用技術`}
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
