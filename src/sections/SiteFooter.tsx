import { ExternalLink } from '../components/ExternalLink'
import { ProfileLinks } from '../components/ProfileLinks'
import { site } from '../data'
import { container } from '../styles/classes'
import { Nightfall } from './Nightfall'
import './footer.css'

const sourceUrl = 'https://github.com/TheTsungYing/TheTsungYing.github.io'

export function SiteFooter() {
  return (
    <footer className="site-ending relative isolate overflow-hidden text-center">
      <Nightfall />
      <div className={`${container} flex flex-col items-center`}>
        <p className="font-display text-ending-name leading-none tracking-[-0.035em] text-horizon-fg">
          {site.name}
        </p>
        <div className="ending-links mt-3 flex flex-wrap items-center justify-center gap-x-6">
          <ProfileLinks label="頁尾個人頁面" />
          <ExternalLink href={sourceUrl}>本站原始碼</ExternalLink>
        </div>
        <a href="#main" className="ending-up" aria-label="回到頁首">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            aria-hidden="true"
          >
            <path d="M12 20V4m-7 7 7-7 7 7" />
          </svg>
        </a>
      </div>
    </footer>
  )
}
