import type { ReactNode } from 'react'
import { link } from '../styles/classes'

interface ExternalLinkProps {
  readonly href: string
  readonly children: ReactNode
  /** 連結文字無法獨立理解時，提供完整的可讀名稱。 */
  readonly label?: string
  /** 附加在預設連結樣式之後的 class。 */
  readonly className?: string
}

/** 對外連結，一律不帶 referrer，也不開新視窗。 */
export function ExternalLink({ href, children, label, className }: ExternalLinkProps) {
  return (
    <a
      href={href}
      rel="noreferrer"
      aria-label={label}
      className={className === undefined ? link : `${link} ${className}`}
    >
      {children}
    </a>
  )
}
