import { Clauses } from '../components/Clauses'
import type { SiteContent } from '../data/content'
import { pixelText } from '../styles/pixelFont'

interface HeroProps {
  readonly content: SiteContent
}

/** 首頁的幽靈與旁邊的招呼。招呼是一般段落，輔助技術讀到一次；樣式在 hero/ghost.css。 */
export function Ghost({ content }: HeroProps) {
  return (
    <div className="ghost-spot relative mx-auto">
      <img
        className="relative w-full"
        src="/images/ghost-hello.webp"
        width={640}
        height={669}
        alt={content.labels.heroLabels.ghostAlt}
        loading="eager"
        draggable={false}
        data-ghost=""
        data-poke="hop"
      />
      <p className="ghost-hi">
        <Clauses text={content.site.greeting} breaks={content.labels.phrasing.clauseBreak} />
      </p>
    </div>
  )
}

export function Intro({ content }: HeroProps) {
  // 建置時依詞分段，窄欄也能避免把中文詞彙拆到兩行。
  const words = new Intl.Segmenter(content.locale.htmlLang, { granularity: 'word' })
  return (
    <div className="sky-copy mx-auto space-y-1 text-balance leading-loose text-horizon-copy">
      {content.site.intro.map((paragraph) => (
        <p key={paragraph}>
          {Array.from(words.segment(paragraph), ({ segment, index }) =>
            /\p{Script=Han}{2}/u.test(segment) ? (
              <span key={index} className="whitespace-nowrap">{segment}</span>
            ) : segment,
          )}
        </p>
      ))}
    </div>
  )
}

/** 標語：像素字，欄寬不夠時只在子句切分處換行。 */
export function Tagline({ content }: HeroProps) {
  return <Clauses text={pixelText(content.site.tagline)} breaks={content.labels.phrasing.clauseBreak} />
}

/** 標語下方的一行成果。一般字體，欄寬不夠時與標語一樣只在子句切分處換行。 */
export function Highlight({ content }: HeroProps) {
  return <Clauses text={content.site.highlight} breaks={content.labels.phrasing.clauseBreak} />
}

export function ProfileActions({ content }: HeroProps) {
  const { site, labels } = content
  return site.profiles.map(({ href, label }) => (
    <a
      key={href}
      className="inline-flex items-center justify-center gap-3 font-semibold border border-horizon-gold/60 hover:bg-horizon-gold hover:text-horizon"
      href={href}
      aria-label={labels.phrasing.ownedLink(site.name, label)}
      rel="noreferrer"
    >
      {label}
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none">
        <path d="M4 16 16 4M5 4h11v11" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    </a>
  ))
}
