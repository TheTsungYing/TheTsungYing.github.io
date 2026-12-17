import { pixelGlyphs } from './pixelGlyphs'

const covered = new Set(pixelGlyphs)

/**
 * 檢查要以像素字顯示的文字都在字型子集裡，回傳原文字。
 *
 * 子集只含用到的字元；缺字的話瀏覽器會無聲地改用系統字型，同一行混出兩種字。
 * 這個檢查在建置時渲染頁面就會執行，缺字時以錯誤中止建置。
 */
export function pixelText(text: string): string {
  const missing = [...new Set(text)].filter((char) => !/\s/u.test(char) && !covered.has(char))
  if (missing.length > 0) {
    throw new Error(
      `像素字子集缺少「${missing.join('')}」（文字：「${text}」）。` +
        '請把這些字加進 scripts/pixel-font-text.txt，再執行 scripts/subset-pixel-font.py 重新產生子集。',
    )
  }
  return text
}
