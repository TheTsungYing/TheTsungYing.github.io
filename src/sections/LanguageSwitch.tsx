import type { SiteContent } from '../data/content'
import './language.css'

/**
 * 切換到其他語言頁的連結，文字是該語言自己的名稱。
 *
 * 首頁放兩份，由 language.css 依寬度只顯示一份（另一份 `display: none`，輔助技術也讀不到）：
 * 寬螢幕在右上角（`corner`），窄螢幕的導覽列已排滿，改在職稱下方（`inline`）。
 * 這個語言或其他語言尚未公開時不輸出。
 */
export function LanguageSwitch({
  content,
  place,
}: {
  readonly content: SiteContent
  readonly place: 'corner' | 'inline'
}) {
  const { alternates, locale, labels } = content
  const others = alternates.filter((other) => other.id !== locale.id)
  if (others.length === 0) return null
  return (
    <nav className={`language-switch language-${place}`} aria-label={labels.headerLabels.languages}>
      {others.map((other) => (
        <a key={other.id} href={other.path} lang={other.htmlLang} hrefLang={other.hreflang}>
          {other.name}
        </a>
      ))}
    </nav>
  )
}
