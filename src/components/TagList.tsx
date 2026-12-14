import { tag } from '../styles/classes'

interface TagListProps {
  readonly items: readonly string[]
  /** 供輔助技術辨識清單用途，例如「AnnealBridge 使用技術」。 */
  readonly label: string
  /** 外距等由呼叫端決定的 class。 */
  readonly className?: string
}

const listClass = 'flex flex-wrap gap-2'

export function TagList({ items, label, className }: TagListProps) {
  if (items.length === 0) {
    return null
  }
  return (
    <ul className={className === undefined ? listClass : `${listClass} ${className}`} aria-label={label}>
      {items.map((item) => (
        <li key={item} className={tag}>
          {item}
        </li>
      ))}
    </ul>
  )
}
