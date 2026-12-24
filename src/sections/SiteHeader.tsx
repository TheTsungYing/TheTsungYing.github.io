import { Fragment } from 'react'
import type { SiteContent } from '../data/content'
import { contactAnchorId } from '../lib/anchors'
import { link } from '../styles/classes'

/** 頁內導覽的四個連結：前三個是區塊，文字取自該語言的導覽短詞，沒有提供時用區塊標題；最後一個連到頁尾的聯絡位置。 */
function navItemsOf(content: SiteContent) {
  const { contactLabels, sectionTitles } = content.labels
  const short = content.navLabels
  return [
    { href: '#projects', label: short?.projects ?? content.exhibits.collection.title },
    { href: '#approach', label: short?.approach ?? content.site.approach.title },
    { href: '#capabilities', label: short?.capabilities ?? sectionTitles.capabilities },
    { href: `#${contactAnchorId}`, label: contactLabels.nav },
  ] as const
}

function SkyToggle({ label }: { readonly label: string }) {
  return (
    <button
      id="profile-sky"
      type="button"
      disabled
      aria-expanded="false"
      aria-controls="instruments"
      aria-label={label}
      title={label}
      className="grid size-11 place-items-center rounded-full text-horizon-light enabled:cursor-pointer enabled:hover:bg-white/10 aria-expanded:bg-white/10"
    >
      <svg aria-hidden="true" className="size-7.5 sm:size-10" viewBox="0 0 40 40" fill="none" stroke="currentColor">
        <ellipse cx="20" cy="20" rx="18" ry="9" transform="rotate(-35 20 20)" />
        <ellipse cx="20" cy="20" rx="18" ry="9" transform="rotate(35 20 20)" />
        <circle cx="20" cy="20" r="3" fill="currentColor" />
      </svg>
    </button>
  )
}

export function SiteHeader({ content }: { readonly content: SiteContent }) {
  const { headerLabels } = content.labels
  return (
    <header className="sky-header sticky top-0 z-50 bg-horizon px-2.5 pt-3 text-horizon-fg sm:px-4 sm:pt-6">
      <a
        className={`${link} absolute top-2 left-2 z-10 -translate-y-[200%] border border-line bg-surface px-3 py-2 focus:translate-y-0`}
        href="#main"
      >
        {headerLabels.skipToContent}
      </a>
      <nav aria-label={headerLabels.nav}>
        <ul className="mx-auto grid max-w-160 grid-cols-[auto_auto_44px_auto_auto] items-center justify-between sm:grid-cols-[1fr_1fr_5rem_1fr_1fr] sm:gap-2">
          {navItemsOf(content).map((item, index) => (
            <Fragment key={item.href}>
              {index === 2 && (
                <li className="justify-self-center">
                  <SkyToggle label={content.sky.skyPanelText.toggle.show} />
                </li>
              )}
              <li>
                <a
                  href={item.href}
                  className="flex min-h-11 items-center justify-center text-xs font-medium hover:text-horizon-light hover:underline hover:underline-offset-6 sm:text-base"
                >
                  {item.label}
                </a>
              </li>
            </Fragment>
          ))}
        </ul>
        {/* 目前區塊的標示：只有一個，換區時由 hero/scroll.ts 移到對應的連結下方。 */}
        <span className="nav-marker" aria-hidden="true" />
      </nav>
    </header>
  )
}
