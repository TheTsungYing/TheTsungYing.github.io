import { ExternalLink } from '../components/ExternalLink'
import { ProfileLinks } from '../components/ProfileLinks'
import { site } from '../data'
import { container } from '../styles/classes'
import './footer.css'

const sourceUrl = 'https://github.com/TheTsungYing/TheTsungYing.github.io'

/**
 * 頁尾：左欄是名字，右欄是連結與回到頂端，兩欄對齊同一條基線。
 * 左欄名字下方預留給之後的一段文字，加入時右欄仍對齊名字的基線，版面不需要重排。
 */
export function SiteFooter() {
  return (
    <footer className="site-ending border-t border-line bg-horizon" data-reveal="pen">
      <div className={`${container} ending-layout`}>
        <div className="ending-identity" data-reveal-item="">
          <p className="font-display text-3xl leading-none tracking-[-0.03em] text-fg">
            {site.name}
          </p>
        </div>
        <div className="ending-actions" data-reveal-item="">
          <div className="ending-links">
            <ProfileLinks label="頁尾個人頁面" />
            <ExternalLink href={sourceUrl}>本站原始碼</ExternalLink>
          </div>
          <a href="#main" className="ending-up" aria-label="回到頁首">
            <svg
              width="20"
              height="20"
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
