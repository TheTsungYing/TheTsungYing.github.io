import type { Project } from '../../data'
import type { SiteContent } from '../../data/content'
import { ExternalLink } from '../../components/ExternalLink'
import { dimensions, diameter, gap } from './measurements'
import { ProjectThumb } from './ProjectThumb'
import { cities, places } from './routes'
import type { AquariumText } from './aquarium'
import type { CacheText } from './cache'
import type { TourText } from './tour'
import type { WorkshopText } from './workshop'

/** 主要專案的展示文字（`content.exhibits`）。 */
type ExhibitCopy = SiteContent['exhibits']
/** 組字用的連接詞與標點（`content.labels.phrasing`）。 */
type Phrasing = SiteContent['labels']['phrasing']

interface ExhibitProps {
  readonly project: Project
  readonly copy: ExhibitCopy
  readonly phrasing: Phrasing
}

function Replay() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="17"
      height="17"
      stroke="currentColor"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 9a7 7 0 1 1 1.7 5.5M3 4v5h5" />
    </svg>
  )
}
function SampleLink({
  href,
  label,
  title,
  phrasing,
}: {
  href: string
  label: string
  title: string
  phrasing: Phrasing
}) {
  return (
    <ExternalLink href={href} className="sample-ref" label={phrasing.sampleLink(label, title)}>
      {label}
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="M3 13 13 3m-9 0h9v9" />
      </svg>
    </ExternalLink>
  )
}
function Tour({ project, copy, phrasing }: ExhibitProps) {
  const tourCopy = copy.tourCopy
  const repo = project.links.find((link) => link.kind === 'repo')?.href
  const text: TourText = { ...copy.routeResults, replay: tourCopy.replay, redo: tourCopy.redo }
  return (
    <figure className="exhibit bridge" data-exhibit="" data-state="static" data-text={JSON.stringify(text)}>
      <div className="show-stage tour-plot">
        <ProjectThumb image={project.thumbnail} />
        <div className="stage-type">{tourCopy.stage}</div>
        <div className="tour-art"></div>
        <div className="tour-hint">
          <svg
            viewBox="0 0 20 20"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8 11V4.5a1.5 1.5 0 0 1 3 0V9l4 .9c.9.2 1.4 1 1.2 1.9l-.8 3.7a2.5 2.5 0 0 1-2.4 2H9.6a2.5 2.5 0 0 1-2-1L4 11.8c-.8-1.2.7-2.5 1.8-1.5z" />
          </svg>
          {tourCopy.hint}
        </div>
        <div className="tour-cities" role="group" aria-label={tourCopy.cities}>
          {cities.map((city) => (
            <button
              type="button"
              key={city}
              data-city={city}
              aria-label={tourCopy.goTo(city)}
              style={{ left: `${places[city][0] * 100}%`, top: `${places[city][1] * 100}%` }}
            />
          ))}
        </div>
        <button className="frame-action" type="button">
          <Replay /> <span>{tourCopy.replay}</span>
        </button>
      </div>
      <figcaption className="show-info">
        <h4>{tourCopy.title}</h4>
        <p>{tourCopy.help}</p>
        <div role="group" aria-label={tourCopy.compare} className="pick-route js-part">
          {[tourCopy.best, tourCopy.detour, tourCopy.missed].map((name) => (
            <button type="button" key={name}>
              {name}
            </button>
          ))}
        </div>
        <div className="tour-result js-part" aria-live="polite" aria-atomic="true">
          <div className="distance">
            <span>{tourCopy.distance}</span>
            <strong />
            <span className="visit-order" />
          </div>
          <p className="verdict" />
        </div>
        {repo && (
          <SampleLink
            href={repo + '/blob/main/examples/tsp.json'}
            label={tourCopy.sample}
            title={tourCopy.title}
            phrasing={phrasing}
          />
        )}
      </figcaption>
    </figure>
  )
}
function Workshop({ project, copy, phrasing }: ExhibitProps) {
  const clipCopy = copy.clipCopy
  const sample = project.links.find((link) => link.kind === 'example')
  const values = [
    [clipCopy.width, dimensions.join(' × ')],
    [clipCopy.diameter, 'Ø ' + diameter.toFixed(1)],
    [clipCopy.opening, gap.toFixed(1)],
  ]
  const text: WorkshopText = { alt: copy.clipFallback.alt, note: copy.clipFallback.note, unit: clipCopy.unit }
  return (
    <figure className="exhibit workshop" data-exhibit="" data-state="static" data-text={JSON.stringify(text)}>
      <div className="show-stage clip-view">
        <ProjectThumb image={project.thumbnail} />
        <div className="stage-type">{clipCopy.stage}</div>
        <canvas aria-label={clipCopy.modelAlt} tabIndex={0} role="img"></canvas>
        <svg className="measurements" aria-hidden="true" width="100%" height="100%"></svg>
        <span className="rotate-hint">{clipCopy.drag}</span>
        <button className="frame-action" type="button">
          <Replay /> {clipCopy.reset}
        </button>
      </div>
      <figcaption className="show-info">
        <h4>{clipCopy.title}</h4>
        <p>{clipCopy.help}</p>
        <div className="pick-size js-part" role="group" aria-label={clipCopy.sizes}>
          {values.map(([label, value]) => (
            <button type="button" key={label}>
              <span>{label}</span>
              <b>
                {value} <small>{clipCopy.unit}</small>
              </b>
            </button>
          ))}
        </div>
        {sample && <SampleLink href={sample.href} label={sample.label} title={clipCopy.title} phrasing={phrasing} />}
      </figcaption>
    </figure>
  )
}
function Cache({ project, copy }: ExhibitProps) {
  const cacheCopy = copy.cacheCopy
  const text: CacheText = copy.cacheResult
  return (
    <figure className="exhibit cache-lab" data-exhibit="" data-state="static" data-text={JSON.stringify(text)}>
      <div className="show-stage cache-stage">
        <ProjectThumb image={project.thumbnail} />
        <span className="stage-type">{cacheCopy.stage}</span>
        <div className="watch">
          <svg viewBox="-102 -102 204 204" fill="none" aria-hidden="true">
            <g stroke="#d8c5b4" strokeWidth="1.4">
              {Array.from({ length: 60 }, (_, i) => (
                <path
                  key={i}
                  d={`M0 -${i % 5 === 0 ? 89 : 94}V-99`}
                  transform={`rotate(${i * 6})`}
                  opacity={i % 5 === 0 ? 0.95 : 0.52}
                />
              ))}
            </g>
            <circle className="track" r="79" strokeWidth="5" stroke="#fff2df26" />
            <g transform="rotate(-90)" stroke="currentColor">
              <circle
                className="clock-hand"
                r="79"
                strokeLinecap="round"
                strokeWidth="5"
                pathLength="1"
                strokeDasharray="1"
              />
              <circle
                className="hand-end"
                cx="79"
                cy="0"
                r="4.5"
                strokeWidth="2"
                fill="currentColor"
              />
            </g>
          </svg>
          <div>
            <small>{cacheCopy.remaining}</small>
            <strong className="clock-num"></strong>
            <span className="phase-note"></span>
          </div>
        </div>
        <div className="time-strip">
          <span>
            {cacheCopy.away} <b className="away-time">3:00</b>
          </span>
          <button type="button" className="again">
            <Replay /> {cacheCopy.replay}
          </button>
        </div>
      </div>
      <figcaption className="show-info">
        <h4>{cacheCopy.title}</h4>
        <p>{cacheCopy.help}</p>
        <div className="pick-route scenarios js-part" role="group" aria-label={cacheCopy.group}>
          <button type="button">{cacheCopy.three}</button>
          <button type="button">{cacheCopy.six}</button>
          <button type="button">{cacheCopy.miss}</button>
        </div>
        <div className="cache-response js-part" aria-live="polite" aria-atomic="true">
          <strong></strong>
          <p></p>
        </div>
        <details className="tune js-part">
          <summary>{cacheCopy.advanced}</summary>
          <div className="scrubber">
            <div className="cache-label">
              <label htmlFor="idle-slider">{cacheCopy.idle}</label>
              <output htmlFor="idle-slider"></output>
            </div>
            <input type="range" id="idle-slider" min="0" max="360" step="5" defaultValue="180" />
            <div className="ruler" aria-hidden="true">
              <span>{cacheCopy.zeroMark}</span>
              <span>{cacheCopy.twoMark}</span>
              <span>{cacheCopy.fourMark}</span>
              <span>{cacheCopy.sixMark}</span>
            </div>
          </div>
          <div className="pick-route cache-choice" role="group" aria-label={cacheCopy.next}>
            <button type="button">{cacheCopy.hit}</button>
            <button type="button">{cacheCopy.missed}</button>
          </div>
          <dl className="sim-facts">
            <div>
              <dt>{cacheCopy.lifetime}</dt>
              <dd className="life"></dd>
            </div>
            <div>
              <dt>{cacheCopy.reads}</dt>
              <dd className="reads"></dd>
            </div>
            <div>
              <dt>{cacheCopy.writes}</dt>
              <dd className="writes"></dd>
            </div>
          </dl>
        </details>
      </figcaption>
    </figure>
  )
}
function Aquarium({ project, copy }: ExhibitProps) {
  const tankCopy = copy.tankCopy
  const { alt, ...tankState } = copy.tankState
  const text: AquariumText = {
    fishBehavior: copy.fishBehavior,
    tankState,
    sceneAlts: [tankCopy.day, tankCopy.dusk, tankCopy.night].map((scene) => alt(scene)),
  }
  return (
    <figure className="exhibit tank-lab" data-exhibit="" data-state="static" data-text={JSON.stringify(text)}>
      <div className="show-stage tank-stage">
        <ProjectThumb image={project.thumbnail} />
        <img
          className="tank-poster"
          width="768"
          height="432"
          alt={tankCopy.posterAlt}
          loading="lazy"
        />
        <video
          className="swim"
          width="768"
          height="432"
          muted
          playsInline
          disablePictureInPicture
          preload="none"
          aria-label={tankCopy.videoAlt}
        ></video>
        <span className="film-label">{tankCopy.film}</span>
        <button type="button" className="frame-action movie-toggle"></button>
        <button type="button" className="frame-action tank-run" hidden></button>
        <button type="button" className="frame-action tank-focus" hidden></button>
      </div>
      <figcaption className="show-info">
        <div className="intro-tank">
          <h4>{tankCopy.title}</h4>
          <p>{tankCopy.help}</p>
          <button className="enter-tank js-part" type="button">
            {tankCopy.enter} <span aria-hidden="true">→</span>
          </button>
          <p className="tank-note js-part" role="status">
            {tankCopy.note}
          </p>
          <div
            className="scene-picker pick-route"
            role="group"
            aria-label={tankCopy.gallery}
            hidden
          >
            <button type="button">{tankCopy.day}</button>
            <button type="button">{tankCopy.dusk}</button>
            <button type="button">{tankCopy.night}</button>
          </div>
        </div>
        <div className="live-tank" hidden>
          <h4>{tankCopy.question}</h4>
          <p className="tank-hint">{tankCopy.hint}</p>
          <div className="tank-buttons">
            <button className="give" type="button">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M4 15q8 9 16 0M3 14h18" />
                <circle cx="8" cy="8" r="1.2" />
                <circle cx="16" cy="9" r="1.2" />
                <circle cx="13" cy="4" r="1.1" />
              </svg>{' '}
              {tankCopy.feed}
            </button>
            <button className="tap" type="button">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="2" fill="currentColor" />
                <path d="M8 7a6 6 0 0 0 0 10m8 0a6 6 0 0 0 0-10M5 4a10 10 0 0 0 0 16m14 0a10 10 0 0 0 0-16" />
              </svg>{' '}
              {tankCopy.tap}
            </button>
          </div>
          <div className="tank-watch">
            <div>
              <span>{tankCopy.behavior}</span>
              <strong className="fish-now">{tankCopy.ready}</strong>
            </div>
            <div className="fish-perception">
              <span>{tankCopy.sense}</span>
              <span className="fish-sense">{tankCopy.waiting}</span>
            </div>
          </div>
          <div className="tank-bottom">
            <button type="button" className="start-over">
              <Replay /> {tankCopy.reset}
            </button>
            <span className="fish-feedback" role="status"></span>
          </div>
          <button className="return-video" type="button">
            {tankCopy.back}
          </button>
        </div>
      </figcaption>
    </figure>
  )
}
/** 順序由 featuredProjects 決定。未提供互動範例的專案照常顯示靜態內容。 */
export function Exhibit({ project, copy, phrasing }: ExhibitProps) {
  switch (project.slug) {
    case 'annealbridge':
      return <Tour project={project} copy={copy} phrasing={phrasing} />
    case 'ai-cad-workshop':
      return <Workshop project={project} copy={copy} phrasing={phrasing} />
    case 'claude-cache-bar':
      return <Cache project={project} copy={copy} phrasing={phrasing} />
    case 'bettabyte':
      return <Aquarium project={project} copy={copy} phrasing={phrasing} />
    default:
      return null
  }
}
