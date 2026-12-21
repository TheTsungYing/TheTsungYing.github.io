/**
 * 產生首頁天空的星表與星座連線：src/sections/hero/assets/stars.bin。一般建置不需要執行。
 *
 *   node scripts/build-stars.mjs [快取目錄]
 *
 * 資料來源是 Wikidata（CC0 1.0）：取所有帶 Bright Star Catalogue 編號（HR）的天體，
 * 讀取赤經（P6257）、赤緯（P6258）、B 與 V 波段的視星等（P1215）與光譜型（P215）。只輸出 Wikidata 的數值與由它們計算出的 B−V，
 * 不使用 Yale Bright Star Catalogue 或 Hipparcos 本身的檔案。
 * 指定快取目錄時，查詢結果存成 CSV，下次直接讀取，方便重現同一份輸出。
 *
 * 星座連線依 Stellarium 天空文化資料庫的 Western (Sky & Telescope) 圖形（western_SnT，CC BY-SA 2.0）：
 * 只取 28 個星座、省略部分線段，每一條線段都是來源畫的線；端點由 Hipparcos 編號換成 HR 編號。
 * https://github.com/Stellarium/stellarium-skycultures/tree/master/western_SnT
 *
 * 檔案格式（little-endian）：
 *   'STR1'、u16 星數、u16 星座數
 *   每顆星：u16 赤經（360° = 65536）、i16 赤緯（90° = 32767）、u8 (V + 2) × 20、i8 (B−V) × 50
 *   每個星座：3 bytes 縮寫、u8 線段數、每條線段兩個 u16 星的索引
 * 星依 V 由亮到暗排列，執行時可以只取前段。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const limit = 5.5
const output = resolve(import.meta.dirname, '../src/sections/hero/assets/stars.bin')
const cache = process.argv[2] ? resolve(process.argv[2]) : undefined

const hr = '?item p:P528 ?s . ?s ps:P528 ?hr ; pq:P972 wd:Q499138 .'
const queries = {
  positions: `SELECT ?item ?hr ?ra ?dec WHERE { ${hr} OPTIONAL { ?item wdt:P6257 ?ra } OPTIONAL { ?item wdt:P6258 ?dec } }`,
  magnitudes: `SELECT ?item ?mag ?band ?rank WHERE { ${hr} ?item p:P1215 ?ms . ?ms ps:P1215 ?mag ; wikibase:rank ?rank . OPTIONAL { ?ms pq:P1227 ?band } }`,
  spectra: `SELECT ?item ?sp WHERE { ${hr} ?item wdt:P215 ?sp }`,
  types: `SELECT ?item ?type WHERE { ${hr} ?item wdt:P31 ?type }`,
}
const V = 'http://www.wikidata.org/entity/Q4892529'
const B = 'http://www.wikidata.org/entity/Q6746395'
const G = 'http://www.wikidata.org/entity/Q66659648'
const K = 'http://www.wikidata.org/entity/Q2520419'

function parse(text) {
  const rows = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = '' }
    else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const [head, ...body] = rows
  return body.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((k, i) => [k, r[i]])))
}

async function load(name) {
  const file = cache && join(cache, name + '.csv')
  if (file && existsSync(file)) return parse(await readFile(file, 'utf8'))
  const url = 'https://query.wikidata.org/sparql?query=' + encodeURIComponent(queries[name])
  const response = await fetch(url, { headers: { accept: 'text/csv', 'user-agent': 'static-site-star-table/1.0 (build script)' } })
  if (!response.ok) throw new Error(`Wikidata ${name}: HTTP ${response.status}`)
  const text = await response.text()
  if (file) {
    await mkdir(cache, { recursive: true })
    await writeFile(file, text)
  }
  return parse(text)
}

const [positions, magnitudes, spectra, types] = await Promise.all(Object.keys(queries).map(load))

/** 同一顆星有多個數值時，優先採用 preferred rank，其次取中位數。 */
function pick(values) {
  if (!values?.length) return undefined
  const preferred = values.filter(v => v.preferred)
  const pool = (preferred.length ? preferred : values).map(v => v.value).sort((a, b) => a - b)
  return pool[Math.floor(pool.length / 2)]
}

const items = new Map()
const entry = id => {
  if (!items.has(id)) items.set(id, { id, hr: new Set(), ra: [], dec: [], V: [], B: [], G: [], K: [], sp: [] })
  return items.get(id)
}
for (const r of positions) {
  const e = entry(r.item)
  e.hr.add(Number(r.hr.replace('HR ', '')))
  if (r.ra) e.ra.push({ value: Number(r.ra) })
  if (r.dec) e.dec.push({ value: Number(r.dec) })
}
for (const r of magnitudes) {
  const e = items.get(r.item)
  if (!e || !Number.isFinite(Number(r.mag))) continue
  const value = { value: Number(r.mag), preferred: r.rank.endsWith('PreferredRank') }
  if (r.band === V) e.V.push(value)
  if (r.band === B) e.B.push(value)
  if (r.band === G) e.G.push(value)
  if (r.band === K) e.K.push(value)
}
for (const r of spectra) items.get(r.item)?.sp.push(r.sp)

// Bright Star Catalogue 收錄了少數不是恆星的天體（星團、超新星）。依 Wikidata 的類型（P31）排除，
// 另外排除三筆類型或座標不適用的項目。
const entity = id => 'http://www.wikidata.org/entity/' + id
// 球狀星團、疏散星團、超新星、新星、超新星遺跡、星系、星雲。
const nonStellar = new Set(['Q11276', 'Q11387', 'Q3937', 'Q6458', 'Q207436', 'Q318', 'Q42372'].map(entity))
const excluded = new Set([
  entity('Q554280'), // HR 92：1572 年的第谷超新星，V −4.0 是爆發時的亮度
  entity('Q921254'), // HR 2496：疏散星團 NGC 2281，項目沒有類型
  entity('Q14555183'), // HR 2002（132 Tau）：赤緯與赤經填成同一個值
])
for (const r of types) if (nonStellar.has(r.type)) excluded.add(r.item)
for (const id of excluded) items.delete(id)

// 只有光譜型時，以主序星的典型 B−V 估計顏色。
const typical = { O: -.32, B: -.16, A: .1, F: .45, G: .68, K: 1.15, M: 1.6, C: 2, N: 2, S: 1.7 }
// 沒有 V 只有 Gaia G 時，以光譜型的典型 BP−RP 換算（Gaia EDR3 文件 5.5.1 節的多項式），誤差約 0.1～0.3 等。
const bpRp = { O: -.3, B: -.15, A: .1, F: .55, G: .82, K: 1.25, M: 2.2, C: 2.5, N: 2.5, S: 2.2 }
const fromG = (g, c) => g + .01760 + .006860 * c + .1732 * c * c
// 連 G 也沒有、只有 2MASS K 時，以光譜型的典型 V−K 換算，誤差約 0.3～0.5 等。M 型（多為長週期變星）的 V−K 差異太大，不換算。
const vK = { O: -.9, B: -.5, A: .2, F: 1, G: 1.6, K: 2.8 }
const stars = []
let estimated = 0
for (const e of items.values()) {
  const ra = pick(e.ra), dec = pick(e.dec)
  const letter = e.sp.map(s => s.trim()[0]).find(c => c in typical)
  let v = pick(e.V)
  if (v === undefined && e.G.length) {
    v = fromG(pick(e.G), bpRp[letter ?? 'G'])
    if (v <= limit) estimated++
  } else if (v === undefined && e.K.length && vK[letter] !== undefined) {
    v = pick(e.K) + vK[letter]
    if (v <= limit) estimated++
  }
  if (ra === undefined || dec === undefined || v === undefined || v > limit) continue
  const b = pick(e.B)
  const bv = b !== undefined && e.V.length ? b - v : letter ? typical[letter] : .4
  stars.push({ ...e, ra, dec, v, bv, spread: Math.max(...e.ra.map(x => Math.abs(x.value - ra)), ...e.dec.map(x => Math.abs(x.value - dec))) })
}
console.log(`[stars] ${estimated} 顆星沒有 V，由 Gaia G 或 2MASS K 與光譜型換算`)

// 同一個 HR 編號對到多個項目時（系統與其中一個子星），只留 V 最亮的一筆。
const byHr = new Map()
for (const s of stars) {
  for (const n of s.hr) {
    const other = byHr.get(n)
    if (!other || s.v < other.v) byHr.set(n, s)
  }
}
const unique = [...new Set(byHr.values())].sort((a, b) => a.v - b.v)
const wide = unique.filter(s => s.spread > .05)
if (wide.length) console.warn(`[stars] ${wide.length} 顆星的多筆座標相差超過 0.05°，採中位數：${wide.slice(0, 8).map(s => [...s.hr][0]).join(', ')}`)

// 星座連線，依 Stellarium 的 Western (Sky & Telescope) 圖形（western_SnT，CC BY-SA 2.0），省略部分線段。
// 每一串是一條折線，以 HR 編號指定端點；註解是對應的拜耳名稱。
const figures = {
  Ori: [[2061, 1790], [2061, 1948, 1903, 1852, 1790], [1948, 2004], [1852, 1788, 1713], [2061, 1879, 1790], [1790, 1543, 1544, 1570], [1543, 1552, 1567, 1601]], // α γ｜α ζ ε δ γ｜ζ κ｜δ η β｜α λ γ｜γ π³ π² π¹｜π³ π⁴ π⁵ π⁶
  CMa: [[2294, 2491, 2693, 2618], [2693, 2827]], // β α δ ε｜δ η
  CMi: [[2943, 2845]], // α β
  Tau: [[1791, 1409, 1373, 1346, 1412, 1457, 1910], [1346, 1239]], // β ε δ¹ γ θ² α ζ｜γ λ
  Gem: [[2891, 2697, 2473, 2286, 2216], [2990, 2905, 2777, 2650, 2421], [2697, 2821, 2905]], // α τ ε μ η｜β υ δ ζ γ｜τ ι υ
  Aur: [[1708, 2088, 2095, 1791, 1577, 1641, 1708]], // α β θ β Tau ι η α
  Per: [[915, 1017, 1122, 1220, 1228, 1203], [1017, 937, 941, 936]], // γ α δ ε ξ ζ｜α ι κ β
  Ari: [[617, 553, 546]], // α β γ
  Cnc: [[3475, 3449, 3461, 3572], [3461, 3249]], // ι γ δ α｜δ β
  Leo: [[3873, 3905, 4031, 4057, 3975, 3982], [3975, 4359, 4534, 4357, 4057], [4357, 4359]], // ε μ ζ γ η α｜η θ β δ γ｜δ θ
  Vir: [[4540, 4689, 4825, 4910, 4932], [4825, 4963, 5056], [4825, 5107]], // β η γ δ ε｜γ θ α｜γ ζ
  Boo: [[5340, 5429, 5435, 5602, 5681, 5506, 5340], [5340, 5235]], // α ρ γ β δ ε α｜α η
  Crv: [[4662, 4757, 4786, 4630, 4662], [4630, 4623]], // γ δ β ε γ｜ε α
  Lib: [[5794, 5787, 5685, 5531, 5603]], // υ γ β α² σ
  Sco: [[5984, 5953, 5944], [5953, 6084, 6134, 6165, 6241, 6247, 6271, 6380, 6553, 6615, 6580, 6508, 6527]], // β¹ δ π｜δ σ α τ ε μ¹ ζ² η θ ι¹ κ υ λ
  Sgr: [[6879, 6746, 6859, 6879, 7194, 7039, 6859], [6859, 6913, 7039], [7039, 7121, 7234, 7194]], // ε γ² δ ε ζ φ δ｜δ λ φ｜φ σ τ ζ
  Oph: [[6556, 6299, 6149, 6056, 6075, 6129, 6175, 6378, 6603, 6556]], // α κ λ δ ε υ ζ η β α
  Her: [[6324, 6212, 6220, 6418, 6324], [6212, 6148], [6324, 6410]], // ε ζ η π ε｜ζ β｜ε δ
  CrB: [[5778, 5747, 5793, 5849, 5889, 5947, 5971]], // θ β α γ δ ε ι
  Lyr: [[7001, 7056, 7106, 7178, 7139, 7056]], // α ζ¹ β γ δ² ζ¹
  Cyg: [[7924, 7796, 7417], [7949, 7796, 7528], [7949, 8115]], // α γ β¹｜ε γ δ｜ε ζ
  Aql: [[7602, 7557, 7525, 7377, 7236], [7377, 7235], [7377, 7570, 7710]], // β α γ δ λ｜δ ζ｜δ η θ
  Del: [[7852, 7882, 7928, 7948, 7906, 7882]], // ε β δ γ α β
  Cru: [[4730, 4763], [4853, 4656]], // α¹ γ｜β δ
  UMa: [[5191, 5054, 4905, 4660, 4301, 4295, 4554, 4660]], // η ζ ε δ α β γ δ
  Cas: [[542, 403, 264, 168, 21]], // ε δ γ α β
  Peg: [[8781, 8775, 15, 39, 8781], [8781, 8634, 8450, 8308], [8775, 8650]], // α β α And γ α｜α ζ θ ε｜β η
  And: [[15, 165, 337, 603]], // α δ β γ¹
}
const index = new Map(unique.map((s, i) => [s, i]))
function find(n) {
  const star = byHr.get(n)
  if (!star || !index.has(star)) throw new Error(`HR ${n} 不在星表裡（Wikidata 沒有位置或 V 星等，或暗於 ${limit} 等）`)
  return index.get(star)
}
const groups = Object.entries(figures).map(([con, chains]) => {
  const segments = []
  for (const chain of chains) {
    for (let i = 1; i < chain.length; i++) segments.push([find(chain[i - 1]), find(chain[i])])
  }
  return { con, segments }
})

const size = 8 + unique.length * 6 + groups.reduce((n, g) => n + 4 + g.segments.length * 4, 0)
const view = new DataView(new ArrayBuffer(size))
let at = 0
for (const c of 'STR1') view.setUint8(at++, c.charCodeAt(0))
view.setUint16(at, unique.length, true); at += 2
view.setUint16(at, groups.length, true); at += 2
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(x)))
for (const s of unique) {
  view.setUint16(at, clamp((s.ra % 360) / 360 * 65536, 0, 65535), true); at += 2
  view.setInt16(at, clamp(s.dec / 90 * 32767, -32767, 32767), true); at += 2
  view.setUint8(at++, clamp((s.v + 2) * 20, 0, 255))
  view.setInt8(at++, clamp(s.bv * 50, -127, 127))
}
for (const { con, segments } of groups) {
  for (const c of con) view.setUint8(at++, c.charCodeAt(0))
  view.setUint8(at++, segments.length)
  for (const [a, b] of segments) {
    view.setUint16(at, a, true); at += 2
    view.setUint16(at, b, true); at += 2
  }
}
await writeFile(output, new Uint8Array(view.buffer))
const count = m => unique.filter(s => s.v <= m).length
console.log(`[stars] ${unique.length} 顆星（V ≤ ${limit}；≤ 4.5：${count(4.5)}，≤ 5：${count(5)}），${groups.length} 個星座、${groups.reduce((n, g) => n + g.segments.length, 0)} 條線段，${size} bytes → ${output}`)
