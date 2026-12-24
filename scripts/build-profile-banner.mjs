/**
 * 產生 GitHub 個人頁 README 的動畫橫幅與 README 草稿。一般建置不需要執行，產出也不會進到網站。
 *
 *   node scripts/build-profile-banner.mjs
 *
 * 輸出：
 *   profile/banner-dark.svg、profile/banner-light.svg   GitHub 深色與淺色主題各一張，背景透明
 *   profile/README.md                                   README 草稿：連到網站的橫幅與一行成果
 *
 * 需要 Python 3.10 以上，以及 fonttools 與 brotli（python -m pip install fonttools brotli），用來讀字形輪廓。
 * Python 的位置可以用環境變數 PYTHON 指定。
 *
 * GitHub 以 <img> 載入 SVG，並帶 `default-src 'none'; style-src 'unsafe-inline'; sandbox`，因此：
 * - 不用 script、web font 與點陣圖；標語的像素字轉成路徑，幽靈以方格資料畫成路徑。
 * - 動畫是 SVG 內的 CSS animation。沒有動畫時的樣式就是完成畫面，出場前的狀態只寫在關鍵影格裡，
 *   不播動畫的環境與「減少動態」看到的都是完整的圖。
 * - 配色分成兩個檔案，由 README 的 <picture> 依 GitHub 的主題選擇。
 *
 * 輸出只取決於 src/data/ 的標語、成果與網站網址、字型檔與本檔的常數，重跑的結果逐位元組相同。
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { siteText } from '../src/data/en/site.ts'
import { site } from '../src/data/site.ts'

const root = resolve(import.meta.dirname, '..')
const font = join(root, 'public/fonts/tsungying-pixel.woff2')
const outputDir = join(root, 'profile')
const budget = 30 * 1024

/**
 * 整張圖共用一種方格，文字、幽靈與星點的像素因此一樣大。以下的位置與尺寸除非另外註明，單位都是格。
 * 像素字的一個 em 是 12 格，字級為 12 × cell = 60。
 */
const cell = 5
const emCells = 12
const size = { width: 168, height: 40 }
/** 標語：左緣、第一行大寫字母的上緣、行距，以及含游標的右側界線（界線以右是星點與幽靈）。 */
const text = { left: 8, top: 7, pitch: 15, right: 103 }
/** 大寫字母的高度，以及它的上緣在字型座標中的位置（格）。 */
const cap = { height: 9, ascent: 8 }
const cursorWidth = 4
const ghostAt = { x: 127, y: 6 }

/** 標語逐字出現的時間（毫秒）：開始前的等待、每個字的間隔、換行時多停的時間。 */
const typing = { lead: 300, step: 70, lineBreak: 260, limit: 3000 }

/**
 * 幽靈，造型取自 public/images/ghost-hello.webp。
 * W 身體、s 陰影、K 眼睛與嘴巴、t 舌頭、p 腮紅、. 透明。
 */
const ghost = [
  '................WWWWWWWW........',
  '..............WWWWWWWWWWWW......',
  '.............WWWWWWWWWWWWWW.....',
  '............WWWWWWWWWWWWWWWW....',
  '...........sWWWWWWWWWWWWWWWWW...',
  '...........sWWWWWWWWWWWWWWWWW...',
  '..........sWWWWWWWWWWWWWWWWWWW..',
  '.WW.......sWWWKKWWWWWWWWKKWWWW..',
  'WWWW.W....sWWKKWKWWWWWWKKWKWWW..',
  'WWWWWW....sWWKKKKWWWWWWKKKKWWW..',
  'sWWWWW....sWWKKKKWWWWWWKKKKWWW..',
  'sWWWWWW...sWWWKKWWWWWWWWKKWWWW..',
  '.sWWWWWWWWWWWWWWWKKKKKKWWWWWWW..',
  '..sWWWWWWWWpppWWWKKttKKWWWpppW..',
  '...ssWWWWWWpppWWWWKttKWWWWpppWW.',
  '....ssWWWWWWWWWWWWWKKWWWWWWWWWW.',
  '.....ssWWWWWWWWWWWWWWWWWWWWWWWWW',
  '......ssssWWWWWWWWWWWWWWWWWWWWWW',
  '........ssWWWWWWWWWWWWWWWWWsWWWW',
  '.........ssWWWWWWWWWWWWWWWsWWWWW',
  '.........ssWWWWWWWWWWWWWWWsWWWWW',
  '.........ssWWWWWWWWWWWWWWWWsWWWs',
  '.........ssWWWWWWWWWWWWWWWWWsss.',
  '.........ssWWWWWWWWWWWWWWWWWWW..',
  '.........ssWWWsWWWWWWsWWWWWWWW..',
  '.........ssWWWsWWWWWWsWWWWsWWWW.',
  '.........ssWWWsWWWWWWsWWWWsWWWWW',
  '.........ssWWssWWWWWssWWWssWWWWW',
  '..........sWW...WWWW...WWW..WWW.',
]

/** 星點：左上角、形狀、顏色（themes 的 stars 索引）與閃爍的週期、延遲（毫秒）。都在標語的範圍之外。 */
const stars = [
  { x: 28, y: 2, shape: 'dot', color: 0, period: 4200, delay: 900 },
  { x: 71, y: 1, shape: 'plus', color: 1, period: 5200, delay: 2100 },
  { x: 99, y: 3, shape: 'dot', color: 2, period: 3800, delay: 400 },
  { x: 115, y: 7, shape: 'plus', color: 0, period: 4600, delay: 0 },
  { x: 107, y: 20, shape: 'dot', color: 1, period: 5000, delay: 1500 },
  { x: 119, y: 29, shape: 'dot', color: 2, period: 4400, delay: 2600 },
  { x: 109, y: 34, shape: 'plus', color: 0, period: 5600, delay: 1100 },
  { x: 50, y: 37, shape: 'dot', color: 1, period: 4800, delay: 3000 },
  { x: 3, y: 35, shape: 'dot', color: 0, period: 5400, delay: 1800 },
  { x: 163, y: 3, shape: 'plus', color: 1, period: 4000, delay: 700 },
  { x: 164, y: 24, shape: 'dot', color: 2, period: 5000, delay: 2300 },
]
const starShapes = {
  dot: ['#'],
  plus: ['.#.', '###', '.#.'],
}

/**
 * 配色。深色版取自 src/styles/global.css 的 --color-horizon-fg、--color-accent、--color-horizon-light 與 --color-agent；
 * 淺色版是同色系的深色調。文字與游標在 GitHub 的底色（深色 #0d1117 與 #22272e，淺色 #ffffff）上達 WCAG AA。
 * outline 是幽靈的外框，只有白底需要。
 */
const themes = {
  dark: {
    text: '#f9f8f4',
    cursor: '#ffd4a2',
    stars: ['#f9f8f4', '#f2cbab', '#80e1dc'],
    ghost: { body: '#f9f8f4', shade: '#c3c8e6', ink: '#15181e', tongue: '#e2788f', cheek: '#f3a0b5' },
  },
  light: {
    text: '#1f2328',
    cursor: '#9a4f00',
    stars: ['#8a6a3c', '#b3661b', '#1b7f7a'],
    ghost: { outline: '#1f2328', body: '#ffffff', shade: '#cdd2ee', ink: '#1f2328', tongue: '#e2788f', cheek: '#f5a9bc' },
  },
}

/** 以 fonttools 讀出字形輪廓，換算成格並改為 y 軸向下、大寫字母上緣為 0。 */
function readGlyphs(characters) {
  const python = process.env.PYTHON ?? 'python'
  const result = spawnSync(python, [join(import.meta.dirname, 'lib/glyph-outlines.py'), font, characters], {
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  if (result.error) throw new Error(`無法執行 ${python}：${result.error.message}（可以用環境變數 PYTHON 指定位置）`)
  if (result.status !== 0) throw new Error(`讀取字形失敗，請確認已安裝 fonttools 與 brotli：\n${result.stderr.trim()}`)
  const { unitsPerEm, glyphs } = JSON.parse(result.stdout)
  const unit = unitsPerEm / emCells
  const toCells = (value) => {
    if (!Number.isInteger(value / unit)) throw new Error(`字形座標 ${value} 沒有對齊像素格（一格 ${unit}）`)
    return value / unit
  }
  return new Map(
    Object.entries(glyphs).map(([char, { advance, contours }]) => [
      char,
      {
        advance: toCells(advance),
        contours: contours.map((points) => points.map(([x, y]) => [toCells(x), cap.ascent - toCells(y)])),
      },
    ]),
  )
}

/** 直角折線的輪廓轉成路徑，at 是原點的位置（格）。同方向的相鄰線段合併。 */
function outlinePath(contours, at) {
  return contours
    .map((points) => {
      const [[startX, startY]] = points
      const moves = []
      for (let i = 1; i < points.length; i++) {
        const dx = points[i][0] - points[i - 1][0]
        const dy = points[i][1] - points[i - 1][1]
        if (dx !== 0 && dy !== 0) throw new Error('字形含有斜線，不是像素字')
        const axis = dx === 0 ? 'v' : 'h'
        const last = moves.at(-1)
        if (last?.axis === axis) last.length += dx + dy
        else moves.push({ axis, length: dx + dy })
      }
      const start = `M${(at.x + startX) * cell} ${(at.y + startY) * cell}`
      return `${start}${moves.map(({ axis, length }) => `${axis}${length * cell}`).join('')}z`
    })
    .join('')
}

/** 方格圖中符合條件的格子轉成路徑，同一列相鄰的格子合併成一個矩形。 */
function cellsPath(width, height, at, isFilled) {
  let path = ''
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isFilled(x, y)) continue
      const start = x
      while (x + 1 < width && isFilled(x + 1, y)) x++
      const length = (x + 1 - start) * cell
      path += `M${(at.x + start) * cell} ${(at.y + y) * cell}h${length}v${cell}h${-length}z`
    }
  }
  return path
}

/** 把標語排成兩行並算出每個字出現的時間；游標跟著移動，最後停在句尾。 */
function layOutTagline(tagline) {
  const lines = tagline.split(/(?<=,) /)
  const glyphs = readGlyphs([...new Set(lines.join(''))].join(''))
  const letters = []
  const cursorStops = [{ time: 0, x: text.left, y: text.top }]
  let time = 0
  lines.forEach((line, row) => {
    const y = text.top + row * text.pitch
    let x = text.left
    if (row > 0) {
      cursorStops.push({ time: time + typing.lineBreak / 2, x, y })
      time += typing.lineBreak
    }
    for (const char of line) {
      const glyph = glyphs.get(char)
      time += typing.step
      if (glyph.contours.length > 0) letters.push({ time, path: outlinePath(glyph.contours, { x, y }) })
      x += glyph.advance
      cursorStops.push({ time, x, y })
      if (x + cursorWidth > text.right) throw new Error(`標語「${line}」太長，會碰到星點與幽靈，請調整排版`)
    }
  })
  if (cursorStops.at(-1).y + cap.height > size.height) throw new Error('標語的行數太多，超出橫幅的高度')
  if (typing.lead + time > typing.limit) throw new Error(`打字動畫 ${typing.lead + time} 毫秒，超過 ${typing.limit} 毫秒`)
  return { letters, cursorStops, duration: time }
}

const escapeXml = (value) =>
  value.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char])

/** 游標移動的關鍵影格：位移相對於句尾，最後一格就是沒有動畫時的位置。 */
function cursorKeyframes({ cursorStops, duration }) {
  const end = cursorStops.at(-1)
  return cursorStops
    .slice(0, -1)
    .map(({ time, x, y }) => {
      const percent = Number(((time / duration) * 100).toFixed(2))
      return `${percent}%{transform:translate(${(x - end.x) * cell}px,${(y - end.y) * cell}px)}`
    })
    .join('')
}

function renderGhost(colors) {
  const height = ghost.length
  const width = ghost[0].length
  const at = (x, y) => ghost[y]?.[x] ?? '.'
  const solid = (x, y) => at(x, y) !== '.'
  const layer = (color, keys) =>
    `<path fill="${color}" d="${cellsPath(width, height, ghostAt, (x, y) => keys.includes(at(x, y)))}"/>`
  const outline = () => {
    const near = (x, y) => solid(x - 1, y - 1) || solid(x, y - 1) || solid(x - 2, y - 1) || solid(x - 1, y - 2) || solid(x - 1, y)
    return `<path fill="${colors.outline}" d="${cellsPath(width + 2, height + 2, { x: ghostAt.x - 1, y: ghostAt.y - 1 }, near)}"/>`
  }
  // 下層鋪滿上層會蓋住的範圍，縮放時相鄰的顏色之間才不會透出底色。
  return [
    ...(colors.outline ? [outline()] : []),
    layer(colors.body, 'WsKtp'),
    layer(colors.shade, 's'),
    layer(colors.cheek, 'p'),
    layer(colors.ink, 'Kt'),
    layer(colors.tongue, 't'),
  ].join('\n')
}

function renderStar({ x, y, shape, color, period, delay }, colors) {
  const rows = starShapes[shape]
  const path = cellsPath(rows[0].length, rows.length, { x, y }, (column, row) => rows[row][column] === '#')
  return `<path class="star" style="animation-duration:${period}ms;animation-delay:${delay}ms" fill="${colors[color]}" d="${path}"/>`
}

function renderBanner(theme, tagline, layout) {
  const width = size.width * cell
  const height = size.height * cell
  const cursor = layout.cursorStops.at(-1)
  const typed = typing.lead + layout.duration
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title" shape-rendering="crispEdges">
<title id="title">${escapeXml(tagline)}</title>
<style>
@keyframes type{from{opacity:0}}
@keyframes move{${cursorKeyframes(layout)}}
@keyframes blink{50%{opacity:0}}
@keyframes float{25%{transform:translateY(${-cell}px)}50%{transform:translateY(${-2 * cell}px)}75%{transform:translateY(${-cell}px)}}
@keyframes twinkle{50%{opacity:.25}}
.letter{animation:type 1ms step-end backwards}
.cursor{animation:move ${layout.duration}ms step-end ${typing.lead}ms backwards,blink 1.1s step-end ${typed}ms infinite}
.ghost{animation:float 3.2s step-end infinite}
.star{animation:twinkle 4s steps(3) infinite}
@media (prefers-reduced-motion:reduce){.letter,.cursor,.ghost,.star{animation:none!important}}
</style>
${stars.map((star) => renderStar(star, theme.stars)).join('\n')}
<g fill="${theme.text}">
${layout.letters.map(({ time, path }) => `<path class="letter" style="animation-delay:${typing.lead + time}ms" d="${path}"/>`).join('\n')}
</g>
<path class="cursor" fill="${theme.cursor}" d="${cellsPath(cursorWidth, cap.height, cursor, () => true)}"/>
<g class="ghost">
${renderGhost(theme.ghost)}
</g>
</svg>
`
}

/** 檔案都放在同一層，複製到個人頁 repo 的根目錄後相對路徑不變。 */
function renderReadme({ tagline, highlight, url }) {
  return `<a href="${escapeXml(url)}">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./banner-light.svg">
  <img src="./banner-light.svg" alt="${escapeXml(tagline)}" width="${size.width * cell}" height="${size.height * cell}">
</picture>
</a>

${highlight}
`
}

const { tagline, highlight } = siteText
if (ghost.some((row) => row.length !== ghost[0].length)) throw new Error('幽靈的方格資料每一列必須一樣長')
const layout = layOutTagline(tagline)
const files = [
  ...Object.entries(themes).map(([name, theme]) => [`banner-${name}.svg`, renderBanner(theme, tagline, layout)]),
  ['README.md', renderReadme({ tagline, highlight, url: site.url })],
]
mkdirSync(outputDir, { recursive: true })
for (const [name, content] of files) {
  const bytes = Buffer.byteLength(content)
  if (bytes > budget) throw new Error(`${name} 是 ${bytes} bytes，超過 ${budget} bytes`)
  writeFileSync(join(outputDir, name), content)
  console.log(`已輸出 profile/${name}（${(bytes / 1024).toFixed(1)} KB）`)
}
console.log(`打字動畫 ${typing.lead + layout.duration} 毫秒`)
