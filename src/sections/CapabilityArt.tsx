import type { ReactElement } from 'react'

const icons: Record<string, ReactElement> = {
  'agent-tooling': (
    <>
      <rect x="7" y="7" width="14" height="14" rx="4" />
      <path d="M11 7V3m6 4V3m-6 22v-4m6 4v-4M3 11h4m-4 6h4m14-6h4m-4 6h4m-9-10-2 3 2 3m4-6 2 3-2 3" />
    </>
  ),
  'verification-gates': <path d="M14 2 24 6v8c0 5-5 9-10 12C9 23 4 19 4 14V6Z M9.7 13.7l3 3 6-6" />,
  'cost-measurement': (
    <>
      <ellipse cx="13" cy="7" rx="9" ry="4" />
      <path d="M4 7v12c0 2.5 4 4 9 4m9-16v5M4 13q2 4 10 4m7-2v10m3-9h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4h-4" />
    </>
  ),
  'spec-driven-development': (
    <path d="M16 3h-10q-2 0-2 2v18q0 2 2 2h13a2 2 0 0 0 2-2v-3M9 9h6m-6 5h3m-3 5h2m4-4 8-8q1-1 2 0l1 1q1 1 0 2l-8 8-4 1Z" />
  ),
  release: <path d="M14 2 25 8v12l-11 6L3 20V8ZM3 8l11 6 11-6M14 26V14M8 5l11 6v5" />,
}

export function CapabilityIcon({ id }: { id: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[id] ?? <circle cx="14" cy="14" r="9" />}
    </svg>
  )
}

function Paint({ colors }: { colors: Record<string, string[]> }) {
  return (
    <defs>
      {Object.entries(colors).map(([name, stops]) => (
        <linearGradient id={`cap-${name}`} key={name} x2=".65" y2="1">
          {stops.map((color, i) => (
            <stop key={color} offset={i / (stops.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      ))}
    </defs>
  )
}

function Route() {
  const nodes = [
    [79, 54],
    [112, 24],
    [150, 32],
    [167, 72],
    [130, 99],
    [92, 90],
    [122, 62],
  ]
  return (
    <>
      <Paint colors={{ amber: ['#ffe7ac', '#f5ac48', '#995026'] }} />
      <g stroke="currentColor" strokeWidth=".85" fill="none">
        {Array.from({ length: 22 }, (_, i) => {
          const j = i * 3
          return (
            <path
              key={i}
              opacity={0.06 + (i % 4) * 0.05}
              d={`M-8 ${65 + j}Q25 ${12 + j * 1.2} 70 ${63 + j * 0.8}T154 ${60 + j * 0.65}Q210 ${1 + j * 1.36} 254 ${63 + j}`}
            />
          )
        })}
      </g>
      <g id="cap-art-annealbridge" className="cap-symbol">
        <g fill="none" stroke="#ffd795" strokeLinejoin="round" strokeWidth="1.6">
          <path
            d="M79 54L112 24L150 32L167 72L130 99L92 90Z M122 62L150 32M122 62L92 90M79 54L122 62L130 99M112 24L122 62L167 72"
            opacity=".67"
          />
          <path
            d="M92 90L79 54L112 24L122 62L150 32L167 72L130 99"
            stroke="#ffde91"
            strokeWidth="3.3"
            className="cap-tracer"
          />
        </g>
        {nodes.map(([cx, cy], i) => (
          <g key={cx} transform={`translate(${cx} ${cy})`}>
            <circle r={i === 6 ? 26 : 16} fill="url(#cap-light-annealbridge)" />
            <circle r={i === 6 ? 10 : 6.5} stroke="#ffe4ab" fill="url(#cap-amber)" />
            <circle cy="-1.5" cx="-1" r="2.75" fill="#fff9e6" />
          </g>
        ))}
      </g>
    </>
  )
}

function Part() {
  return (
    <>
      <Paint
        colors={{
          jade: ['#b6fff5', '#57d7c2', '#255f78'],
          plane: ['#5bb7ca', '#204173'],
          shade: ['#285f74', '#07243c'],
          shine: ['#fff', '#95ffec', '#39ceb9'],
        }}
      />
      <g stroke="#79dacd" fill="none" strokeWidth=".6" opacity=".32">
        {Array.from({ length: 25 }, (_, i) => (
          <path key={i} d={`M${i * 19 - 215} 0l226 127 M${i * 19 + 6} 0l-226 127`} />
        ))}
      </g>
      <g fill="none" stroke="#90edea" opacity=".75">
        <path d="M53 32l64-31M57 23l12 12M101 2l10 11 M169 42l25 12v47l-23-13 M187 54h13m-13 45h13" />
        <ellipse cx="120" cy="85" rx="89" ry="34" strokeDasharray="4 6" opacity=".56" />
      </g>
      <g id="cap-art-ai-cad-workshop" className="cap-symbol">
        <g stroke="#a9fff1" strokeLinejoin="round" strokeWidth="1.1">
          <path
            d="M72 47L115 23L169 52V83L125 108L72 77Z"
            fill="url(#cap-shade)"
            stroke="none"
            opacity=".7"
          />
          <path d="M72 47L125 76V107L72 77Z" fill="url(#cap-plane)" />
          <path d="M125 76L169 51V82L125 107Z" fill="url(#cap-shade)" />
          <path d="M72 47L116 22L169 51L125 76Z" fill="url(#cap-jade)" />
          <path d="M72 47V31L116 7V22Z" fill="url(#cap-shine)" />
          <path d="M72 31L87 39V55L72 47Z" fill="url(#cap-plane)" />
          <path d="M87 39L131 15V30L87 55Z" fill="url(#cap-shade)" />
          <path d="M72 31L116 7L131 15L87 39Z" fill="url(#cap-shine)" />
          <ellipse cx="128" cy="51" rx="17" ry="9.5" fill="url(#cap-shade)" />
          <path d="M114 55q15-10 28 0q-13 10-28 0" stroke="none" fill="#4dc8c7" opacity=".8" />
          <path d="M87 85V72q0-12 11-6l9 5q6 4 6 14v15Z" stroke="none" fill="url(#cap-shade)" />
          <path d="M87 85V72q0-12 11-6l9 5q6 4 6 14v15" fill="none" />
          <ellipse
            cx="147"
            cy="80"
            rx="6"
            ry="9.3"
            transform="skewY(-27) translate(0 75)"
            fill="url(#cap-plane)"
          />
        </g>
        <path
          className="cap-tracer"
          d="M72 47L125 76L169 51M87 39L131 15"
          stroke="white"
          strokeWidth="2"
          fill="none"
        />
      </g>
    </>
  )
}

function Cache() {
  return (
    <>
      <Paint
        colors={{
          copper: ['#ffdac6', '#ff926c', '#ad4461'],
          brass: ['#fff1ba', '#fa8d51', '#ba3b3d'],
          ink: ['#232c41', '#1a1e32', '#1a1120'],
          flame: ['#fffcf6', '#ffcf6d', '#ffb34f'],
        }}
      />
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            opacity={0.14 + 0.03 * i}
            d={`M-9 ${67 + 15 * Math.cos(i * 0.5)}C45 ${67 - i * 3} 20 ${12 + i * 3} 74 ${45 + i * 2} S190 ${126 - i * 7} 249 ${24 + i * 6}`}
          />
        ))}
      </g>
      <g id="cap-art-claude-cache-bar" className="cap-symbol">
        {[40, 20, 0].map((y) => (
          <g key={y} transform={`translate(0 ${y})`} strokeLinejoin="round">
            <path
              d="M69 34L120 13L171 34V43Q171 46 167 48L125 68Q120 70 115 68L73 48Q69 46 69 43Z"
              fill="url(#cap-ink)"
              stroke="#fc9b81"
              strokeWidth="1.4"
            />
            <path
              d="M72 38Q66 34 73 31L115 11Q120 9 125 11L167 31Q174 34 168 38L125 58Q120 60 115 58Z"
              fill={y === 0 ? 'url(#cap-copper)' : 'url(#cap-brass)'}
              stroke="#ffdab8"
              strokeWidth="1.2"
            />
            <path d="M84 49l8 4m5 2l2 1" stroke="#ffac7c" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ))}
        <path
          d="M137 16L95 35L114 39L100 54L147 32L125 29Z"
          fill="url(#cap-flame)"
          stroke="#fffcf5"
          strokeWidth="1.3"
          className="cap-bolt"
        />
      </g>
    </>
  )
}

function Betta() {
  return (
    <>
      <Paint
        colors={{
          blue: ['#f7f5ff', '#75caff', '#3676e2', '#142e65'],
          red: ['#ff3465', '#ff7c86', '#963391', '#433095'],
          deep: ['#746bec', '#3686e1', '#173066'],
        }}
      />
      <g opacity=".45" stroke="currentColor" strokeWidth=".8" fill="none">
        {Array.from({ length: 11 }, (_, i) => (
          <circle
            key={i}
            cx={i % 2 === 0 ? 32 + i * 3 : 218 - i * 4}
            cy={(8 + i * 73) % 114}
            r={1 + ((i * 5) % 7)}
          />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} opacity=".32" d={`M0 ${105 + i * 4} Q92 ${62 + i * 8} 240 ${99 + i * 5}`} />
        ))}
      </g>
      <g id="cap-art-bettabyte" className="cap-symbol">
        <g transform="translate(120 61) scale(.83 .92) translate(-120 -61)">
          <g className="cap-tail">
            <path
              fill="url(#cap-deep)"
              d="M122 59C154 63 146 23 184 14Q211 7 198 29Q231 28 211 52Q227 62 202 79Q210 97 186 91C162 97 150 67 125 70Z"
            />
            <path
              fill="url(#cap-red)"
              d="M123 62C151 53 162 16 197 18Q171 28 181 38L216 37Q185 59 213 63Q194 80 168 68Q199 83 188 90Q176 95 147 75Z"
            />
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                d={`M129 64 Q170 ${12 + i * 7} ${189 + Math.sin((i / 13) * Math.PI) * 21} ${12 + i * 6}`}
                stroke="#ffc5e7"
                opacity=".44"
                fill="none"
                strokeWidth=".9"
              />
            ))}
          </g>
          <path
            fill="url(#cap-red)"
            d="M72 52C69 15 132 26 146 8Q166 14 126 51ZM72 70C81 117 150 94 165 110Q183 94 117 63Z"
          />
          <path
            fill="url(#cap-blue)"
            d="M60 52Q64 14 111 21C139 23 145 21 148 9C152 29 123 23 112 43ZM80 70Q103 102 155 100Q134 85 126 66Z"
          />
          <path
            fill="url(#cap-blue)"
            d="M30 57Q40 39 67 38C115 35 119 60 145 58L145 71C117 65 101 89 58 77Q35 71 30 57Z"
          />
          <path
            d="M31 58Q65 49 92 63T145 65Q109 65 89 72Q61 80 31 58"
            fill="#182861"
            opacity=".65"
          />
          <path fill="url(#cap-red)" d="M53 69Q64 83 81 84L68 71Q85 81 103 69L75 56Z" />
          <path
            d="M63 43Q75 61 56 69M40 50Q69 30 108 49"
            fill="none"
            stroke="#d8f5ff"
            strokeWidth="2"
            opacity=".8"
          />
          <circle cx="48" cy="54" r="5.8" fill="#111b3b" stroke="#ceeefd" strokeWidth="1.7" />
          <circle cx="46" cy="52" r="1.9" fill="white" />
        </g>
      </g>
    </>
  )
}

const drawings: Record<string, () => ReactElement> = {
  annealbridge: Route,
  'ai-cad-workshop': Part,
  'claude-cache-bar': Cache,
  bettabyte: Betta,
}

export function ProjectArt({ slug, compact }: { slug: string; compact: boolean }) {
  const Drawing = drawings[slug]
  if (!Drawing) {
    return (
      <svg
        viewBox="0 0 24 24"
        className="size-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <rect x="5" y="3" width="15" height="18" rx="2" />
        <path d="M2 7h6m-6 5h6m-6 5h6m4-10h5m-5 4h5" />
      </svg>
    )
  }
  if (compact) {
    return (
      <svg viewBox={slug === 'bettabyte' ? '35 -16 170 158' : '57 0 126 122'} aria-hidden="true">
        <use href={`#cap-art-${slug}`} />
      </svg>
    )
  }
  return (
    <span className="cap-scene">
      <svg viewBox="0 0 240 124" aria-hidden="true">
        <defs>
          <radialGradient id={`cap-light-${slug}`}>
            <stop stopColor="currentColor" stopOpacity=".56" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="120"
          cy="71"
          rx="133"
          ry="103"
          fill={`url(#cap-light-${slug})`}
          opacity=".37"
        />
        <Drawing />
      </svg>
    </span>
  )
}
