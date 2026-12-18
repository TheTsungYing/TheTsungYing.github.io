import { ExternalLink } from '../components/ExternalLink'
import { ProfileLinks } from '../components/ProfileLinks'
import { site } from '../data'
import { terminal } from '../data/terminal'
import { container } from '../styles/classes'
import './footer.css'

const sourceUrl = 'https://github.com/TheTsungYing/TheTsungYing.github.io'

/** commit 結尾的一行 trailer。欄寬不夠時只在冒號後換行。 */
function Trailer({ line }: { readonly line: string }) {
  const split = line.indexOf(': ')
  if (split < 0) return <span className="block whitespace-nowrap">{line}</span>
  return (
    <span className="block">
      <span className="whitespace-nowrap">{line.slice(0, split + 1)}</span>{' '}
      <span className="whitespace-nowrap">{line.slice(split + 2)}</span>
    </span>
  )
}

/**
 * 頁尾：左欄是名字與下方的一句話，右欄是連結與回到頂端，右欄對齊名字的基線。
 * 回到頂端是幽靈加上細線箭頭；點擊時幽靈往上飄走再回到頁首（backToTop.ts），
 * 停用 JS 或偏好減少動態效果時是一般的頁內連結。
 */
export function SiteFooter() {
  return (
    <footer className="site-ending border-t border-line bg-horizon" data-reveal="pen">
      <div className={`${container} ending-layout`}>
        <div className="ending-identity" data-reveal-item="">
          <div className="ending-sign">
            <p className="font-display text-3xl leading-none tracking-[-0.03em] text-fg">
              {site.name}
            </p>
            {/* 隱藏的終端機的入口（src/sections/terminal/）。停用 JS 時維持 hidden。 */}
            <button
              type="button"
              className="ending-term"
              aria-label={terminal.openLabel}
              aria-haspopup="dialog"
              aria-keyshortcuts="/ `"
              hidden
            >
              <span aria-hidden="true">&gt;_</span>
            </button>
          </div>
          <p className="ending-note">
            {site.footerNote.map((line) => (
              <Trailer key={line} line={line} />
            ))}
          </p>
        </div>
        <div className="ending-actions" data-reveal-item="">
          <div className="ending-links">
            <ProfileLinks label="頁尾個人頁面" />
            <ExternalLink href={sourceUrl}>本站原始碼</ExternalLink>
          </div>
          <a href="#main" className="ending-up" aria-label="回到頁首">
            <span className="ending-ghost">
              <img
                src="/images/ghost-hello.webp"
                alt=""
                width="640"
                height="669"
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              aria-hidden="true"
            >
              <path d="M12 20V4m-7 7 7-7 7 7" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  )
}
