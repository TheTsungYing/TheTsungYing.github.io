import { ExternalLink } from '../components/ExternalLink'
import { ProfileLinks } from '../components/ProfileLinks'
import { site } from '../data'
import { container } from '../styles/classes'

const sourceUrl = 'https://github.com/TheTsungYing/TheTsungYing.github.io'

export function SiteFooter() {
  return (
    <footer className="text-sm text-muted">
      <div className={`${container} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4`}>
        <p className="font-bold">{site.name}</p>
        <ProfileLinks label="頁尾個人頁面" />
        <p>
          <ExternalLink href={sourceUrl}>本站原始碼</ExternalLink>
        </p>
      </div>
    </footer>
  )
}
