import type { CSSProperties } from 'react'
import { site } from '../data'

const graphemes = new Intl.Segmenter(site.lang, { granularity: 'grapheme' })

interface SplitTextProps {
  readonly text: string
}

/**
 * 把標題文字拆成一個字一個元素，供逐字的捲動動態使用。
 *
 * 每個字是 inline-block，瀏覽器由內容計算無障礙名稱時會在字之間插入空白，因此拆開的字對輔助技術隱藏，
 * 由使用的標題以 `aria-label` 提供同一份完整文字。拆開的字仍是可選取、可複製的原文，字之間不插入任何字元；
 * 英文以空白分詞，詞內不斷行。`--c` 是字的順序，`--n` 是字數，樣式在 `src/styles/motion.css`。
 */
export function SplitText({ text }: SplitTextProps) {
  let index = 0
  const parts = text.split(/(\s+)/).filter(Boolean)
  const count = parts.reduce((sum, part) => (/\s/.test(part) ? sum : sum + [...graphemes.segment(part)].length), 0)
  return (
    <span className="split-text" aria-hidden="true" style={{ '--n': count } as CSSProperties}>
      {parts.map((part, wordIndex) =>
        /\s/.test(part) ? (
          part
        ) : (
          <span key={wordIndex} className="split-word">
            {Array.from(graphemes.segment(part), ({ segment }) => (
              <span key={index} className="split-char" style={{ '--c': index++ } as CSSProperties}>
                {segment}
              </span>
            ))}
          </span>
        ),
      )}
    </span>
  )
}
