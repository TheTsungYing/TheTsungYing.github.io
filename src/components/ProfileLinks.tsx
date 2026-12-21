import type { SiteContent } from '../data/content'
import type { Site } from '../data/types'
import { inlineList } from '../styles/classes'
import { ExternalLink } from './ExternalLink'

interface ProfileLinksProps {
  /** 名字與個人頁面清單取自 `site`。 */
  readonly site: Site
  /** 組出每個連結的無障礙名稱（`phrasing.ownedLink`）。 */
  readonly phrasing: SiteContent['labels']['phrasing']
  /** 同一頁出現多組時，以不同名稱區分。 */
  readonly label: string
  /** 外距等由呼叫端決定的 class。 */
  readonly className?: string
}

export function ProfileLinks({ site, phrasing, label, className }: ProfileLinksProps) {
  if (site.profiles.length === 0) {
    return null
  }
  return (
    <ul className={className === undefined ? inlineList : `${inlineList} ${className}`} aria-label={label}>
      {site.profiles.map((profile) => (
        <li key={profile.href}>
          <ExternalLink href={profile.href} label={phrasing.ownedLink(site.name, profile.label)}>
            {profile.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  )
}
