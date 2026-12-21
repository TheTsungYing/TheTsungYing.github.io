import type { CSSProperties } from 'react'

interface SplitTextProps {
  readonly text: string
  /** 頁面語言的 BCP 47 標籤（`Locale.htmlLang`），依它建立分字用的 `Intl.Segmenter`。 */
  readonly lang: string
}

/**
 * 把標題文字拆成一個字一個元素，供逐字的捲動動態使用。
 *
 * 每個字是 inline-block，瀏覽器由內容計算無障礙名稱時會在字之間插入空白，因此拆開的字對輔助技術隱藏，
 * 由使用的標題以 `aria-label` 提供同一份完整文字。拆開的字仍是可選取、可複製的原文，字之間不插入任何字元；
 * 英文以空白分詞，詞內不斷行。`--c` 是字的順序，`--n` 是字數，樣式在 `src/styles/motion.css`。
 */
export function SplitText({ text, lang }: SplitTextProps) {
  const { tokens, count } = tokenize(text, new Intl.Segmenter(lang, { granularity: 'grapheme' }))
  return (
    <span className="split-text" aria-hidden="true" style={{ '--n': count } as CSSProperties}>
      {tokens.map((token, tokenIndex) =>
        typeof token === 'string' ? (
          token
        ) : (
          <span key={tokenIndex} className="split-word">
            {token.chars.map((char, offset) => (
              <span key={offset} className="split-char" style={{ '--c': token.start + offset } as CSSProperties}>
                {char}
              </span>
            ))}
          </span>
        ),
      )}
    </span>
  )
}

/** 一個詞：拆開的字，以及第一個字在整段文字中的順序。 */
interface Word {
  readonly chars: readonly string[]
  readonly start: number
}

/** 空白原樣保留為字串，其餘拆成詞。字的順序在這裡算完，render 階段只讀取。 */
function tokenize(
  text: string,
  graphemes: Intl.Segmenter,
): { readonly tokens: readonly (string | Word)[]; readonly count: number } {
  const tokens: (string | Word)[] = []
  let count = 0
  for (const part of text.split(/(\s+)/)) {
    if (part === '') continue
    if (/\s/.test(part)) {
      tokens.push(part)
      continue
    }
    const chars = Array.from(graphemes.segment(part), ({ segment }) => segment)
    tokens.push({ chars, start: count })
    count += chars.length
  }
  return { tokens, count }
}
