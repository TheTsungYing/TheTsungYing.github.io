/**
 * GitHub 貢獻日曆的資料形狀與換算，建置時的元件與瀏覽器端的幽靈共用。
 *
 * 日曆只有日期、次數與等級，不含任何 repo 的資訊。日期是連續的，所以只記第一天的日期，
 * 第 i 筆就是第一天加 i 天。格子以週為欄、星期為列（星期日在最上面），與 GitHub 個人頁相同。
 */

/** GitHub 的五個等級：0 為沒有次數，4 為最多。 */
export type ContributionLevel = 0 | 1 | 2 | 3 | 4

export interface ContributionCalendar {
  /** 第一天，YYYY-MM-DD。 */
  readonly start: string
  /** 每一天的次數，從第一天開始依序排列。 */
  readonly counts: readonly number[]
  /** 每一天的等級，與 counts 一一對應。 */
  readonly levels: readonly ContributionLevel[]
}

export interface CalendarDay {
  readonly index: number
  /** YYYY-MM-DD。 */
  readonly iso: string
  readonly year: number
  /** 1 到 12。 */
  readonly month: number
  readonly date: number
  /** 0 為星期日。 */
  readonly weekday: number
  /** 所在的欄（第幾週，從 0 起算）與列（等於星期）。 */
  readonly column: number
  readonly row: number
}

/** 格子的座標：一格 10 個單位、間距 2 個單位，SVG 的 viewBox 以此計算。 */
export const CELL = 10
export const PITCH = 12

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_MS = 86_400_000

/** YYYY-MM-DD 換成 UTC 零時的毫秒數；格式不符時回傳 NaN。只用 UTC 換算，結果與時區無關。 */
export function parseIsoDate(iso: string): number {
  const match = ISO_DATE.exec(iso)
  if (!match) return Number.NaN
  const [, y, m, d] = match.map(Number)
  const time = Date.UTC(y, m - 1, d)
  const back = new Date(time)
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? time : Number.NaN
}

function isoOf(time: number) {
  return new Date(time).toISOString().slice(0, 10)
}

/** 第一天是星期幾。 */
export function startWeekday(calendar: ContributionCalendar): number {
  return new Date(parseIsoDate(calendar.start)).getUTCDay()
}

export function dayAt(calendar: ContributionCalendar, index: number): CalendarDay {
  const time = parseIsoDate(calendar.start) + index * DAY_MS
  const day = new Date(time)
  const slot = startWeekday(calendar) + index
  return {
    index,
    iso: isoOf(time),
    year: day.getUTCFullYear(),
    month: day.getUTCMonth() + 1,
    date: day.getUTCDate(),
    weekday: day.getUTCDay(),
    column: Math.floor(slot / 7),
    row: slot % 7,
  }
}

/** 格子的欄數（週數）。 */
export function columnCount(calendar: ContributionCalendar): number {
  return Math.ceil((startWeekday(calendar) + calendar.counts.length) / 7)
}

export function totalOf(calendar: ContributionCalendar): number {
  return calendar.counts.reduce((sum, count) => sum + count, 0)
}

/** 檢查資料自洽：日期格式正確、次數為非負整數、等級在範圍內且與次數一致（沒有次數才是 0 級）。 */
export function isValidCalendar(calendar: ContributionCalendar): boolean {
  const { counts, levels } = calendar
  return (
    Number.isFinite(parseIsoDate(calendar.start)) &&
    counts.length > 0 &&
    counts.length === levels.length &&
    counts.every((count, i) => Number.isSafeInteger(count) && count >= 0 && (count === 0) === (levels[i] === 0)) &&
    levels.every((level) => Number.isInteger(level) && level >= 0 && level <= 4)
  )
}

/** HTML 屬性用的編碼：次數以逗號分隔，等級是一串數字。 */
export function encodeCalendar(calendar: ContributionCalendar) {
  return {
    'data-start': calendar.start,
    'data-counts': calendar.counts.join(','),
    'data-levels': calendar.levels.join(''),
  }
}

/** 由 HTML 屬性讀回日曆；任何一項不符時回傳 undefined。 */
export function decodeCalendar(element: HTMLElement | SVGElement): ContributionCalendar | undefined {
  const { start, counts, levels } = element.dataset
  if (start === undefined || counts === undefined || levels === undefined || !/^[0-4]+$/.test(levels)) return undefined
  const calendar: ContributionCalendar = {
    start,
    counts: counts.split(',').map((value) => (/^\d+$/.test(value) ? Number(value) : Number.NaN)),
    levels: Array.from(levels, (value) => Number(value) as ContributionLevel),
  }
  return isValidCalendar(calendar) ? calendar : undefined
}
