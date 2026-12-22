import type { SiteContent } from '../data/content'
import type { SectionId } from '../data/types'

interface SectionPathProps {
  /** 頁面語言的全部內容（`contentFor(locale)`）。 */
  readonly content: SiteContent
  /** 這個標題所屬的區塊。 */
  readonly section: SectionId
}

const base =
  'absolute bottom-full left-0 font-mono text-xs leading-none font-normal tracking-normal whitespace-nowrap text-muted'

/**
 * 區塊大標題上方的路徑，像終端機提示字元前的工作目錄。放在標題元素內、絕對定位到標題上方既有的留白，
 * 不佔版面，跟著標題一起進場。標題需要是定位容器（`displayTitle` 已含 `relative`）。
 *
 * 有終端機的語言輸出成按鈕：點了開啟終端機，並在輸入列預先填好列出這一區的指令（launcher.ts 讀 `data-term-command`）。
 * HTML 裡是 `disabled`，外觀與純文字相同；launcher 確認瀏覽器支援才啟用，停用 JS 時就只是一行路徑。
 * 沒有終端機的語言維持裝飾用的文字，對輔助技術隱藏。
 */
export function SectionPath({ content, section }: SectionPathProps) {
  const path = content.site.sectionPaths[section]
  const terminal = content.terminal?.terminal
  if (!terminal) {
    return (
      <span className={`${base} pointer-events-none mb-2`} aria-hidden="true">
        {path}
      </span>
    )
  }
  const name = terminal.sections.find((candidate) => candidate.id === section)?.name
  // 只有 projects 底下有東西可列，其他區塊列出家目錄。
  const command = section === 'projects' && name ? `ls ${name}` : 'ls'
  return (
    <button
      type="button"
      className={`${base} section-path pt-2 pr-3 pb-2`}
      aria-label={`${terminal.openLabel}${content.labels.phrasing.colon}${path}`}
      aria-haspopup="dialog"
      data-term-open=""
      data-term-command={command}
      disabled
    >
      {path}
    </button>
  )
}
