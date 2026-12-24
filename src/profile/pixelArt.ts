/**
 * GitHub 個人頁兩張動畫 SVG 共用的像素素材：幽靈的方格資料、配色與畫方格的函式。
 *
 * 使用者是橫幅的產生器（scripts/build-profile-banner.mjs，直接以 Node.js 執行）與貢獻格子（contributions.ts，
 * 由網站建置輸出）。前者不經過打包，所以本檔不匯入其他模組。改動後兩張圖都要重新產生並檢視。
 */

export type ThemeName = 'dark' | 'light'

interface GhostColors {
  /** 幽靈的外框，只有白底需要。 */
  readonly outline?: string
  readonly body: string
  readonly shade: string
  readonly ink: string
  readonly tongue: string
  readonly cheek: string
}

interface ProfileTheme {
  readonly text: string
  readonly cursor: string
  readonly stars: readonly string[]
  readonly ghost: GhostColors
  readonly contributions: {
    /** 沒有次數的格子。以半透明疊在底色上，GitHub 的兩種深色底色都分得出格子。 */
    readonly empty: { readonly color: string; readonly opacity: number }
    /** 草稿狀態：游標掃過、幽靈還沒檢查的格子。 */
    readonly draft: string
    /** 等級 1 到 4。 */
    readonly levels: readonly [string, string, string, string]
  }
}

/** 一塊方格的位置與大小，單位是 SVG 的座標。pitch 是相鄰兩格的距離，省略時與 cell 相同（沒有間隔）。 */
interface CellGrid {
  readonly columns: number
  readonly rows: number
  readonly left: number
  readonly top: number
  readonly cell: number
  readonly pitch?: number
}

/**
 * 幽靈，造型取自 public/images/ghost-hello.webp。
 * W 身體、s 陰影、K 眼睛與嘴巴、t 舌頭、p 腮紅、. 透明。每一列一樣長。
 */
const ghost: readonly string[] = [
  '...........WWWWWWWW........',
  '.........WWWWWWWWWWWW......',
  '........WWWWWWWWWWWWWW.....',
  '.......WWWWWWWWWWWWWWWW....',
  '......sWWWWWWWWWWWWWWWWW...',
  '......sWWWWWWWWWWWWWWWWW...',
  '.....sWWWWWWWWWWWWWWWWWWW..',
  '.....sWWWKKWWWWWWWWKKWWWW..',
  '.WW..sWWKKWKWWWWWWKKWKWWW..',
  'WWWW.sWWKKKKWWWWWWKKKKWWW..',
  'WWWW.sWWKKKKWWWWWWKKKKWWW..',
  'sWWW.sWWWKKWWWWWWWWKKWWWW..',
  'sWWWWWWWWWWWKKKKKKWWWWWWW..',
  '.sWWWWpppWWWKKttKKWWWpppW..',
  '.ssWWWpppWWWWKttKWWWWpppWW.',
  '..ssWWWWWWWWWWKKWWWWWWWWWW.',
  '...ssWWWWWWWWWWWWWWWWWWWWWW',
  '....sWWWWWWWWWWWWWWWWWWWWWW',
  '....sWWWWWWWWWWWWWWWWWsWWWW',
  '....ssWWWWWWWWWWWWWWWsWWWWW',
  '....ssWWWWWWWWWWWWWWWsWWWWW',
  '....ssWWWWWWWWWWWWWWWWsWWWs',
  '....ssWWWWWWWWWWWWWWWWWsss.',
  '....ssWWWWWWWWWWWWWWWWWWW..',
  '....ssWWWsWWWWWWsWWWWWWWW..',
  '....ssWWWsWWWWWWsWWWWsWWWW.',
  '....ssWWWsWWWWWWsWWWWsWWWWW',
  '....ssWWssWWWWWssWWWssWWWWW',
  '.....sWW...WWWW...WWW..WWW.',
]

if (ghost.some((row) => row.length !== ghost[0].length)) throw new Error('幽靈的方格資料每一列必須一樣長')

/** 幽靈的寬高（格），不含外框。 */
export const ghostSize = { width: ghost[0].length, height: ghost.length }

/**
 * 配色。深色版取自 src/styles/global.css 的 --color-horizon-fg、--color-accent、--color-horizon-light 與 --color-agent；
 * 淺色版是同色系的深色調。文字與游標在 GitHub 的底色（深色 #0d1117 與 #22272e，淺色 #ffffff）上達 WCAG AA。
 * 深色版貢獻格子的等級就是網站的 --activity-l0 到 --activity-l4（src/sections/activity/activity.css）換算後的結果。
 */
export const themes: Readonly<Record<ThemeName, ProfileTheme>> = {
  dark: {
    text: '#f9f8f4',
    cursor: '#ffd4a2',
    stars: ['#f9f8f4', '#f2cbab', '#80e1dc'],
    ghost: { body: '#f9f8f4', shade: '#c3c8e6', ink: '#15181e', tongue: '#e2788f', cheek: '#f3a0b5' },
    contributions: {
      empty: { color: '#e6edf3', opacity: 0.09 },
      draft: '#6b3d12',
      levels: ['#4d443a', '#826f59', '#bc9d7b', '#ffd4a2'],
    },
  },
  light: {
    text: '#1f2328',
    cursor: '#9a4f00',
    stars: ['#8a6a3c', '#b3661b', '#1b7f7a'],
    ghost: { outline: '#1f2328', body: '#ffffff', shade: '#cdd2ee', ink: '#1f2328', tongue: '#e2788f', cheek: '#f5a9bc' },
    contributions: {
      empty: { color: '#1f2328', opacity: 0.08 },
      draft: '#d8c8b8',
      levels: ['#f7c58c', '#e39a45', '#c06a10', '#8a4500'],
    },
  },
}

/** 方格圖中符合條件的格子轉成路徑；沒有間隔時，同一列相鄰的格子合併成一個矩形。 */
export function cellsPath(
  { columns, rows, left, top, cell, pitch = cell }: CellGrid,
  isFilled: (column: number, row: number) => boolean,
): string {
  let path = ''
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      if (!isFilled(x, y)) continue
      const start = x
      while (pitch === cell && x + 1 < columns && isFilled(x + 1, y)) x++
      const length = (x - start) * pitch + cell
      path += `M${left + start * pitch} ${top + y * pitch}h${length}v${cell}h${-length}z`
    }
  }
  return path
}

/** 畫出幽靈，left 與 top 是方格資料左上角的位置；有外框時向外多一格。 */
export function renderGhost(
  colors: GhostColors,
  { left, top, cell }: { readonly left: number; readonly top: number; readonly cell: number },
): string {
  const { width, height } = ghostSize
  const at = (x: number, y: number) => ghost[y]?.[x] ?? '.'
  const solid = (x: number, y: number) => at(x, y) !== '.'
  const layer = (color: string, keys: string) =>
    `<path fill="${color}" d="${cellsPath({ columns: width, rows: height, left, top, cell }, (x, y) => keys.includes(at(x, y)))}"/>`
  const outline = (color: string) => {
    const near = (x: number, y: number) =>
      solid(x - 1, y - 1) || solid(x, y - 1) || solid(x - 2, y - 1) || solid(x - 1, y - 2) || solid(x - 1, y)
    const grid = { columns: width + 2, rows: height + 2, left: left - cell, top: top - cell, cell }
    return `<path fill="${color}" d="${cellsPath(grid, near)}"/>`
  }
  // 下層鋪滿上層會蓋住的範圍，縮放時相鄰的顏色之間才不會透出底色。
  return [
    ...(colors.outline ? [outline(colors.outline)] : []),
    layer(colors.body, 'WsKtp'),
    layer(colors.shade, 's'),
    layer(colors.cheek, 'p'),
    layer(colors.ink, 'Kt'),
    layer(colors.tongue, 't'),
  ].join('\n')
}
