/**
 * 建置結果的靜態檢查，不需要瀏覽器。本機與 CI 都在 `npm run build` 之後執行：
 *
 *   npm run check:site            檢查 dist/
 *   node scripts/check-site.mjs <目錄>
 *
 * 對輸出目錄裡的每一個 HTML 檔：
 *   1. 頁內錨點：每個 `href="#…"`（以及指向站內頁面的 `…#片段`）都有對應的 id。
 *   2. 站內連結與資源：`href`、`src`、`srcset`、`poster` 與 head 的圖片網址，凡是指向本站的，檔案都在輸出目錄裡；
 *      頁面引用的 CSS 裡的 `url()` 也一樣。
 *   3. 標題：全頁一個 h1，標題階層不跳級。
 *   4. 對外連結：`<a>` 連到其他網站的都有 `rel="noreferrer"`（mailto 與站內連結除外）。
 *   5. 圖片尺寸：og:image 宣告的寬高、icon 的 `sizes` 與實際圖檔相同；`<img>` 宣告的寬高比與圖檔相同。
 *
 * HTML 以正規表示式切出標籤與屬性（註解、script 與 style 的內容先移除），只依賴 Node.js 內建模組。
 * 有任何一項不通過時結束碼為 1。
 */
import { existsSync, statSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative, resolve, sep } from 'node:path'
import { site } from '../src/data/site.ts'

const root = resolve(import.meta.dirname, '..')
const dist = resolve(process.argv[2] ?? join(root, 'dist'))
const origin = new URL(site.url).origin
/** 每一項最多列出幾個沒通過的例子。 */
const SAMPLE = 8
/** `<img>` 宣告與實際寬高比可接受的相對誤差（四捨五入造成的差距）。 */
const RATIO_TOLERANCE = 0.01

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }

function decodeEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name) => {
    if (name[0] === '#') {
      const code = name[1].toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1))
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return ENTITIES[name.toLowerCase()] ?? match
  })
}

/** 切出所有開始標籤與屬性。註解與 script、style 的內容不是標籤，先移除（保留標籤本身的屬性）。 */
function parse(html) {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b([^>]*)>[\s\S]*?<\/\1\s*>/gi, '<$1$2></$1>')
  const elements = []
  for (const match of cleaned.matchAll(/<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const attrs = new Map()
    for (const attr of match[2].matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      attrs.set(attr[1].toLowerCase(), decodeEntities(attr[2] ?? attr[3] ?? attr[4] ?? ''))
    }
    elements.push({ name: match[1].toLowerCase(), attrs })
  }
  return elements
}

/** 輸出目錄裡所有檔案的相對路徑（以 / 分隔）。 */
async function listFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
}

/** 頁面在正式網址上的位置，用來解析相對網址。 */
function pageUrl(file) {
  const path = file === 'index.html' ? '' : file.endsWith('/index.html') ? file.slice(0, -'index.html'.length) : file
  return new URL(path, site.url)
}

/** 指向本站的網址對應到輸出目錄的哪個檔案；不是本站或不是 http(s) 時回傳 undefined。 */
function siteFile(url) {
  if (url.origin !== origin) return undefined
  let path
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    path = url.pathname
  }
  const relativePath = path.replace(/^\/+/, '')
  if (relativePath === '' || relativePath.endsWith('/')) return `${relativePath}index.html`
  const full = join(dist, relativePath)
  if (!extname(relativePath) && existsSync(full) && statSync(full).isDirectory()) return `${relativePath}/index.html`
  return relativePath
}

function resolveUrl(value, base) {
  try {
    return new URL(value.trim(), base)
  } catch {
    return undefined
  }
}

// —— 圖檔尺寸（只讀檔頭）——

function jpegSize(buffer) {
  let offset = 2
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) return undefined
    const marker = buffer[offset + 1]
    const length = buffer.readUInt16BE(offset + 2)
    // SOF0–SOF15，不含 DHT（C4）、JPG（C8）、DAC（CC）。
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) }
    }
    offset += 2 + length
  }
  return undefined
}

function webpSize(buffer) {
  const chunk = buffer.toString('ascii', 12, 16)
  if (chunk === 'VP8X') return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) }
  if (chunk === 'VP8 ') return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff }
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21)
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) }
  }
  return undefined
}

/** 回傳圖檔的寬高；ICO 回傳所有內含尺寸。不認得的格式回傳 undefined。 */
async function imageSizes(file) {
  const buffer = await readFile(join(dist, file))
  if (buffer.toString('ascii', 1, 4) === 'PNG') return [{ width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }]
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return [jpegSize(buffer)].filter(Boolean)
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return [webpSize(buffer)].filter(Boolean)
  if (buffer.readUInt16LE(0) === 0 && buffer.readUInt16LE(2) === 1) {
    const count = buffer.readUInt16LE(4)
    return Array.from({ length: count }, (_, i) => ({
      width: buffer[6 + i * 16] || 256,
      height: buffer[7 + i * 16] || 256,
    }))
  }
  return undefined
}

// —— 檢查 ——

const results = new Map()
function record(check, failure) {
  if (!results.has(check)) results.set(check, [])
  if (failure !== undefined) results.get(check).push(failure)
}

const CHECKS = {
  anchors: '頁內錨點都有對應的 id',
  resources: '站內連結與資源都在輸出目錄裡',
  headings: '全頁一個 h1，標題階層不跳級',
  rel: '對外連結都有 rel="noreferrer"',
  images: 'og:image、icon 與 <img> 宣告的尺寸和圖檔相同',
}

async function main() {
  if (!existsSync(join(dist, 'index.html'))) {
    console.error(`找不到 ${join(dist, 'index.html')}，請先執行 npm run build。`)
    process.exit(1)
  }
  for (const check of Object.keys(CHECKS)) record(check)

  const files = await listFiles(dist)
  const fileSet = new Set(files)
  const pages = files.filter((file) => file.endsWith('.html'))
  const ids = new Map()
  const parsed = new Map()
  for (const page of pages) {
    const elements = parse(await readFile(join(dist, page), 'utf8'))
    parsed.set(page, elements)
    ids.set(page, new Set(elements.filter((element) => element.attrs.has('id')).map((element) => element.attrs.get('id'))))
  }

  /** 確認站內網址的檔案存在；帶片段且指向 HTML 時，再確認那一頁有這個 id。 */
  function checkTarget(page, raw, url, { requireFile = true } = {}) {
    const target = url.hash.length > 1 && url.origin === origin && url.pathname === pageUrl(page).pathname ? page : siteFile(url)
    if (target === undefined) return
    if (requireFile && !fileSet.has(target)) {
      record('resources', `${page}：${raw}（找不到 ${target}）`)
      return
    }
    if (url.hash.length > 1 && target.endsWith('.html')) {
      let fragment = url.hash.slice(1)
      try {
        fragment = decodeURIComponent(fragment)
      } catch {
        // 編碼不合法時照原樣比對。
      }
      if (!ids.get(target)?.has(fragment)) record('anchors', `${page}：${raw}`)
    }
  }

  const stylesheets = new Map()
  for (const page of pages) {
    const base = pageUrl(page)
    const elements = parsed.get(page)

    // 1、2：連結、資源與錨點。
    for (const element of elements) {
      const values = []
      for (const name of ['href', 'src', 'poster']) {
        if (element.attrs.has(name)) values.push(element.attrs.get(name))
      }
      if (element.attrs.has('srcset')) {
        for (const candidate of element.attrs.get('srcset').split(',')) {
          const value = candidate.trim().split(/\s+/)[0]
          if (value) values.push(value)
        }
      }
      if (element.name === 'meta' && /^(og:image|og:image:url|og:image:secure_url|twitter:image)$/.test(element.attrs.get('property') ?? element.attrs.get('name') ?? '')) {
        values.push(element.attrs.get('content') ?? '')
      }
      for (const raw of values) {
        if (raw === '' || /^(mailto|tel|javascript|data|blob):/i.test(raw.trim())) continue
        const url = resolveUrl(raw, base)
        if (url === undefined) {
          record('resources', `${page}：無法解析的網址 ${raw}`)
          continue
        }
        if (raw.startsWith('#')) {
          checkTarget(page, raw, url, { requireFile: false })
          continue
        }
        checkTarget(page, raw, url)
        if (element.name === 'link' && (element.attrs.get('rel') ?? '').split(/\s+/).includes('stylesheet')) {
          const file = siteFile(url)
          if (file !== undefined && fileSet.has(file)) stylesheets.set(file, url)
        }
      }
    }

    // 3：標題。
    const headings = elements.filter((element) => /^h[1-6]$/.test(element.name))
    const h1 = headings.filter((element) => element.name === 'h1').length
    if (h1 !== 1) record('headings', `${page}：h1 × ${h1}`)
    let previous = 0
    for (const [index, heading] of headings.entries()) {
      const level = Number(heading.name[1])
      if (level > previous + 1) {
        const label = heading.attrs.get('id') ?? heading.attrs.get('aria-label') ?? `第 ${index + 1} 個標題`
        record('headings', `${page}：h${previous || '?'} → h${level}（${label}）`)
      }
      previous = level
    }

    // 4：對外連結。
    for (const element of elements) {
      if (!['a', 'area'].includes(element.name) || !element.attrs.has('href')) continue
      const url = resolveUrl(element.attrs.get('href'), base)
      if (url === undefined || !/^https?:$/.test(url.protocol) || url.origin === origin) continue
      const rel = (element.attrs.get('rel') ?? '').toLowerCase().split(/\s+/)
      if (!rel.includes('noreferrer')) record('rel', `${page}：${element.attrs.get('href')}`)
    }

    // 5：圖片尺寸。
    const meta = (key) => elements.find((element) => element.name === 'meta' && (element.attrs.get('property') ?? element.attrs.get('name')) === key)?.attrs.get('content')
    const ogImage = meta('og:image')
    if (ogImage !== undefined) {
      const url = resolveUrl(ogImage, base)
      const file = url && siteFile(url)
      const width = Number(meta('og:image:width'))
      const height = Number(meta('og:image:height'))
      if (file !== undefined && fileSet.has(file) && (meta('og:image:width') !== undefined || meta('og:image:height') !== undefined)) {
        const [size] = (await imageSizes(file)) ?? []
        if (size === undefined) record('images', `${page}：讀不出 ${file} 的尺寸`)
        else if (size.width !== width || size.height !== height) record('images', `${page}：og:image 宣告 ${width}×${height}，${file} 實際 ${size.width}×${size.height}`)
      }
    }
    for (const element of elements) {
      if (element.name === 'link' && /\bicon\b/.test(element.attrs.get('rel') ?? '') && element.attrs.has('sizes') && element.attrs.get('sizes') !== 'any') {
        const url = resolveUrl(element.attrs.get('href') ?? '', base)
        const file = url && siteFile(url)
        if (file === undefined || !fileSet.has(file)) continue
        const sizes = await imageSizes(file)
        for (const declared of element.attrs.get('sizes').split(/\s+/)) {
          const [width, height] = declared.toLowerCase().split('x').map(Number)
          if (sizes === undefined) record('images', `${page}：讀不出 ${file} 的尺寸`)
          else if (!sizes.some((size) => size.width === width && size.height === height)) {
            record('images', `${page}：${file} 宣告 sizes="${declared}"，實際 ${sizes.map((size) => `${size.width}×${size.height}`).join('、')}`)
          }
        }
      }
      if (element.name === 'img' && element.attrs.has('width') && element.attrs.has('height')) {
        const url = resolveUrl(element.attrs.get('src') ?? '', base)
        const file = url && siteFile(url)
        if (file === undefined || !fileSet.has(file)) continue
        const [size] = (await imageSizes(file)) ?? []
        if (size === undefined) continue
        const declared = Number(element.attrs.get('width')) / Number(element.attrs.get('height'))
        const actual = size.width / size.height
        if (!(Math.abs(declared - actual) / actual <= RATIO_TOLERANCE)) {
          record('images', `${page}：<img src="${element.attrs.get('src')}"> 宣告 ${element.attrs.get('width')}×${element.attrs.get('height')}，實際 ${size.width}×${size.height}`)
        }
      }
    }
  }

  // 2（續）：頁面引用的 CSS 裡的 url() 與 @import。
  for (const [file, url] of stylesheets) {
    const css = (await readFile(join(dist, file), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '')
    for (const match of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)|@import\s+["']([^"']+)["']/g)) {
      const raw = match[1] ?? match[2] ?? match[3] ?? match[4] ?? ''
      if (raw === '' || raw.startsWith('#') || /^(data|blob):/i.test(raw)) continue
      const target = resolveUrl(raw, url)
      if (target === undefined) record('resources', `${file}：無法解析的網址 ${raw}`)
      else {
        const asset = siteFile(target)
        if (asset !== undefined && !fileSet.has(asset)) record('resources', `${file}：url(${raw})（找不到 ${asset}）`)
      }
    }
  }

  let failed = 0
  console.log(`檢查 ${relative(root, dist) || dist}：${pages.length} 個 HTML 檔、${stylesheets.size} 個 CSS 檔`)
  for (const [check, title] of Object.entries(CHECKS)) {
    const failures = [...new Set(results.get(check))]
    if (failures.length === 0) {
      console.log(`PASS ${title}`)
      continue
    }
    failed += 1
    console.log(`FAIL ${title}`)
    for (const failure of failures.slice(0, SAMPLE)) console.log(`     ${failure}`)
    if (failures.length > SAMPLE) console.log(`     …還有 ${failures.length - SAMPLE} 個`)
  }
  console.log(failed === 0 ? '全部通過。' : `${failed} 項沒有通過。`)
  process.exitCode = failed === 0 ? 0 : 1
}

await main()
