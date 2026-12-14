import { site } from '../data'
import { inlineList } from '../styles/classes'
import { ExternalLink } from './ExternalLink'

interface ProfileLinksProps {
  /** 同一頁出現多組時，以不同名稱區分。 */
  readonly label: string
  /** 外距等由呼叫端決定的 class。 */
  readonly className?: string
}

export function ProfileLinks({ label, className }: ProfileLinksProps) {
  if (site.profiles.length === 0) {
    return null
  }
  return (
    <ul className={className === undefined ? inlineList : `${inlineList} ${className}`} aria-label={label}>
      {site.profiles.map((profile) => (
        <li key={profile.href}>
          <ExternalLink href={profile.href} label={`${site.name} 的 ${profile.label}`}>
            {profile.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  )
}
