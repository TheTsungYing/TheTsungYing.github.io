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
 *   6. 語言頁（src/data/locales.ts）：每種語言的首頁存在、`<html lang>` 相符；非中文的語言頁，文字、屬性值
 *      （`aria-label`、`alt`、`title`、`data-*` 等，網址類屬性除外）與 JSON-LD 都不含中文字與全形標點，
 *      標了中文 `lang` 的元素與其子孫除外。每種語言首頁的路徑底下都有 llms.txt 與 humans.txt，非中文的那一份
 *      不含中文字（連結的網址除外）。每種語言的首頁在 doctype 之後都有一段含原始碼網址的註解，非中文頁的不含中文字；其他頁面沒有。
 *   7. 未公開的語言頁有 `noindex`、不在 sitemap，其他頁面也沒有連到它；已公開的語言頁沒有 `noindex`、在 sitemap 裡。
 *   8. 語言版本：每種語言首頁的 canonical 與 og:url 是自己的網址。已公開的語言超過一種時，每一頁的 hreflang 都列出
 *      全部已公開的語言（含自己）與 `x-default`，並有連到其他每種語言、標了該語言 `lang` 的連結；其他頁面不輸出 hreflang。
 *
 * HTML 以正規表示式切出標籤與屬性（註解、script 與 style 的內容先移除），只依賴 Node.js 內建模組。
 * 有任何一項不通過時結束碼為 1。
 */
import { existsSync, statSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative, resolve, sep } from 'node:path'
import { fallbackLocaleId, locales } from '../src/data/locales.ts'
import { site } from '../src/data/site.ts'

const root = resolve(import.meta.dirname, '..')
const dist = resolve(process.argv[2] ?? join(root, 'dist'))
const origin = new URL(site.url).origin
/** 本站原始碼的 repo（與 src/data/index.ts 的 `sourceRepository` 相同）。 */
const sourceRepository = `https://github.com/${site.handle}/${site.handle}.github.io`
/** 緊接在 doctype 之後的註解；doctype 必須是檔案的第一個內容，才是標準模式。 */
const SOURCE_COMMENT = /^<!doctype html>\s*<!--([\s\S]*?)-->/i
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
  language: '語言頁的 <html lang> 相符，非中文頁不含中文字（標了中文 lang 的元素除外）',
  texts: '每種語言都有 llms.txt 與 humans.txt，非中文的那一份不含中文字',
  comment: '首頁的 doctype 之後都有含原始碼網址的註解，非中文頁的不含中文字，其他頁面沒有',
  publishing: '未公開的語言頁有 noindex、不在 sitemap、沒有被連結；已公開的語言頁可被索引且在 sitemap',
  alternates: '語言頁的 canonical、og:url 是自己的網址，hreflang 與語言切換連結列出所有已公開的語言',
}

// —— 語言 ——

/** 中文字（漢字）與中日韓標點、全形符號。 */
const HAN = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u
/** 沒有結束標籤的元素。 */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
/** 值是網址的屬性：網址裡的錨點可能是 repo README 的中文標題，不算頁面文字。 */
const URL_ATTRIBUTES = new Set(['href', 'src', 'srcset', 'poster', 'action', 'cite', 'data-src'])
const isChinese = (lang) => /^zh\b/i.test(lang)

/**
 * 找出頁面上不在中文 `lang` 範圍內的中文字：文字節點、屬性值與 JSON-LD。
 * script（JSON-LD 以外）與 style 的內容不是頁面文字，先移除；回傳最多 SAMPLE 筆含上下文的例子。
 */
function chineseOutsideLang(html) {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style\b([^>]*)>[\s\S]*?<\/style\s*>/gi, '<style$1></style>')
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (match, attrs, body) =>
      /type\s*=\s*["']?application\/ld\+json/i.test(attrs) ? `<script${attrs}>${body}</script>` : `<script${attrs}></script>`)
  const found = []
  const stack = [{ name: '#document', chinese: false }]
  const report = (where, value) => {
    const index = value.search(HAN)
    found.push(`${where}：「${value.slice(Math.max(0, index - 12), index + 24).replace(/\s+/g, ' ').trim()}」`)
  }
  for (const match of cleaned.matchAll(/<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g)) {
    const [, closing, opening, rawAttrs, selfClosing, text] = match
    const current = stack.at(-1)
    if (closing !== undefined) {
      const name = closing.toLowerCase()
      const index = stack.findLastIndex((entry) => entry.name === name)
      if (index > 0) stack.length = index
      continue
    }
    if (text !== undefined) {
      if (!current.chinese && HAN.test(text)) report(`<${current.name}> 的文字`, decodeEntities(text))
      continue
    }
    const name = opening.toLowerCase()
    const [element] = parse(`<${opening}${rawAttrs}>`)
    const lang = element.attrs.get('lang')
    const chinese = lang === undefined ? current.chinese : isChinese(lang)
    if (!chinese) {
      for (const [attr, value] of element.attrs) {
        if (!URL_ATTRIBUTES.has(attr) && HAN.test(value)) report(`<${name} ${attr}>`, value)
      }
    }
    if (!VOID.has(name) && selfClosing !== '/') stack.push({ name, chinese })
  }
  return found
}

/** sitemap 列出的所有網址。 */
async function sitemapUrls(files) {
  const urls = new Set()
  for (const file of files.filter((name) => /^sitemap.*\.xml$/.test(name))) {
    const xml = await readFile(join(dist, file), 'utf8')
    for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) urls.add(decodeEntities(match[1]))
  }
  return urls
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

  // 6、7：語言頁與公開狀態。
  const homes = new Set(locales.map((locale) => `${locale.path.replace(/^\//, '')}index.html`))
  for (const page of pages.filter((name) => !homes.has(name))) {
    if (SOURCE_COMMENT.test(await readFile(join(dist, page), 'utf8'))) record('comment', `${page}：不是首頁，不該有註解`)
  }
  const listed = await sitemapUrls(files)
  for (const locale of locales) {
    const page = `${locale.path.replace(/^\//, '')}index.html`
    const url = new URL(locale.path, site.url).href
    if (!fileSet.has(page)) {
      record('language', `${locale.id}：找不到 ${page}`)
      continue
    }
    const html = await readFile(join(dist, page), 'utf8')
    const htmlLang = parsed.get(page).find((element) => element.name === 'html')?.attrs.get('lang')
    if (htmlLang !== locale.htmlLang) record('language', `${page}：<html lang="${htmlLang ?? ''}">，應為 ${locale.htmlLang}`)
    if (!isChinese(locale.htmlLang)) {
      for (const failure of chineseOutsideLang(html)) record('language', `${page} ${failure}`)
    }
    for (const name of ['llms.txt', 'humans.txt']) {
      const file = `${locale.path.replace(/^\//, '')}${name}`
      if (!fileSet.has(file)) {
        record('texts', `${locale.id}：找不到 ${file}`)
        continue
      }
      if (isChinese(locale.htmlLang)) continue
      // 網址不算文字：括號內的連結目的地先移除。
      const lines = (await readFile(join(dist, file), 'utf8')).split('\n')
        .map((line) => line.replace(/\]\([^)]*\)/g, ']'))
      for (const line of lines.filter((text) => HAN.test(text)).slice(0, SAMPLE)) record('texts', `${file}：「${line.slice(0, 40)}」`)
    }
    const comment = SOURCE_COMMENT.exec(html)?.[1]
    if (comment === undefined) record('comment', `${page}：doctype 之後沒有註解`)
    else {
      if (!comment.includes(sourceRepository)) record('comment', `${page}：註解裡沒有 ${sourceRepository}`)
      if (!isChinese(locale.htmlLang) && HAN.test(comment)) record('comment', `${page}：註解含有中文字`)
    }
    const robots = parsed.get(page).find((element) => element.name === 'meta' && element.attrs.get('name') === 'robots')?.attrs.get('content') ?? ''
    const noindex = /\bnoindex\b/i.test(robots)
    if (locale.published) {
      if (noindex) record('publishing', `${page}：已公開卻有 noindex`)
      if (!listed.has(url)) record('publishing', `${page}：已公開卻不在 sitemap（${url}）`)
      continue
    }
    if (!noindex) record('publishing', `${page}：未公開卻沒有 noindex`)
    if (listed.has(url)) record('publishing', `${page}：未公開卻列在 sitemap`)
    for (const other of pages.filter((name) => name !== page)) {
      const base = pageUrl(other)
      for (const element of parsed.get(other)) {
        if (!element.attrs.has('href')) continue
        const target = resolveUrl(element.attrs.get('href'), base)
        if (target !== undefined && target.origin === origin && new URL(locale.path, site.url).pathname === target.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/')) {
          record('publishing', `${other}：<${element.name} href="${element.attrs.get('href')}"> 連到未公開的 ${locale.path}`)
        }
      }
    }
  }

  // 8：語言版本的對應。
  const homeOf = (locale) => new URL(locale.path, site.url).href
  const published = locales.filter((locale) => locale.published)
  for (const locale of locales) {
    const page = `${locale.path.replace(/^\//, '')}index.html`
    const elements = parsed.get(page)
    if (elements === undefined) continue
    const links = elements.filter((element) => element.name === 'link')
    const canonical = links.filter((element) => element.attrs.get('rel') === 'canonical').map((element) => element.attrs.get('href'))
    if (canonical.join() !== homeOf(locale)) record('alternates', `${page}：canonical 是「${canonical.join('、')}」，應為 ${homeOf(locale)}`)
    const ogUrl = elements.find((element) => element.name === 'meta' && element.attrs.get('property') === 'og:url')?.attrs.get('content')
    if (ogUrl !== homeOf(locale)) record('alternates', `${page}：og:url 是「${ogUrl ?? ''}」，應為 ${homeOf(locale)}`)

    const versions = locale.published && published.length > 1 ? published : []
    const fallback = versions.find((other) => other.id === fallbackLocaleId)
    const expected = [
      ...versions.map((other) => `${other.hreflang} ${homeOf(other)}`),
      ...(fallback === undefined ? [] : [`x-default ${homeOf(fallback)}`]),
    ]
    const actual = links
      .filter((element) => element.attrs.get('rel') === 'alternate' && element.attrs.has('hreflang'))
      .map((element) => `${element.attrs.get('hreflang')} ${element.attrs.get('href')}`)
    if (actual.toSorted().join('\n') !== expected.toSorted().join('\n')) {
      record('alternates', `${page}：hreflang 是「${actual.join('、')}」，應為「${expected.join('、')}」`)
    }
    for (const other of versions.filter((version) => version.id !== locale.id)) {
      const linked = elements.some((element) => element.name === 'a' && element.attrs.get('lang') === other.htmlLang
        && resolveUrl(element.attrs.get('href') ?? '', pageUrl(page))?.href === homeOf(other))
      if (!linked) record('alternates', `${page}：沒有連到 ${other.path}、標了 lang="${other.htmlLang}" 的語言切換連結`)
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
