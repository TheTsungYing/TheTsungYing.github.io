import { site } from '../data'

export function Ghost() {
  return (
    <img
      className="pointer-events-none relative mx-auto w-50 select-none"
      src="/images/ghost-hello.webp"
      width={640}
      height={669}
      alt="揮手打招呼的白色幽靈"
      loading="eager"
      data-ghost=""
    />
  )
}

export function Intro() {
  // 建置時依詞分段，窄欄也能避免把中文詞彙拆到兩行。
  const words = new Intl.Segmenter(site.lang, { granularity: 'word' })
  return (
    <div className="sky-copy mx-auto space-y-1 text-balance leading-loose text-horizon-copy">
      {site.intro.map((paragraph) => (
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

/** 讓兩個並列的形容詞留在同一行，文案變動時回到自然換行。 */
export function Tagline() {
  const split = site.tagline.indexOf('可驗證')
  if (split <= 0) return site.tagline
  return (
    <>
      {site.tagline.slice(0, split)}
      <span className="max-[720px]:block">{site.tagline.slice(split)}</span>
    </>
  )
}

export function ProfileActions() {
  return site.profiles.map(({ href, label }) => (
    <a
      key={href}
      className="inline-flex items-center justify-center gap-3 font-semibold border border-horizon-gold/60 hover:bg-horizon-gold hover:text-horizon"
      href={href}
      aria-label={`${site.name} 的 ${label}`}
      rel="noreferrer"
    >
      {label}
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none">
        <path d="M4 16 16 4M5 4h11v11" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    </a>
  ))
}
