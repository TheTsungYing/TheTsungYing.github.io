/**
 * 主要專案的狀態列：資料形狀與日期換算。建置時的取資料（fetchStatus.ts）與卡片元件共用。
 *
 * 元件只接收已經換算好的文字，render 階段不讀取時間；年份的判斷在取資料時完成。
 */

/** 預設分支最新一筆提交的檢查總結。沒有檢查、還在執行或無法判定時不輸出，所以只有兩種值。 */
export type CheckResult = 'passed' | 'failed'

export interface StatusDate {
  /** 台灣時間的日期，YYYY-MM-DD，用於 `<time datetime>`。 */
  readonly datetime: string
  /** 台灣時間的月與日。畫面上的寫法由各語言的 `statusCopy.date` 決定。 */
  readonly month: number
  readonly day: number
  /** 年份與建置當天不同時才有，畫面上才寫出年份。 */
  readonly year?: number
}

/** 一個專案的狀態；取不到的項目不出現。三項都取不到的專案不會有這個物件。 */
export interface ProjectStatus {
  readonly checks?: CheckResult
  /** 預設分支最新一筆提交的日期。 */
  readonly updated?: StatusDate
  /** 最新一筆正式發佈（不含草稿與預先發佈）的發佈日期。 */
  readonly released?: StatusDate
}

/** 以專案 slug 為鍵。 */
export type ProjectStatuses = Readonly<Partial<Record<string, ProjectStatus>>>

const TIME_ZONE = 'Asia/Taipei'

const taipeiDate = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})

interface CalendarDate {
  readonly year: number
  readonly month: number
  readonly day: number
}

/** 把時間點換成台灣時間的年月日。 */
function toTaipei(time: Date): CalendarDate {
  const parts = taipeiDate.formatToParts(time)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)
  return { year: pick('year'), month: pick('month'), day: pick('day') }
}

/**
 * 把 GitHub 回傳的 ISO 8601 時間換成狀態列的日期。`today` 為建置當下，用來判斷要不要寫年份。
 * 時間格式不符時回傳 undefined。
 */
export function toStatusDate(iso: string, today: Date): StatusDate | undefined {
  const time = new Date(iso)
  if (!/^\d{4}-\d{2}-\d{2}T/.test(iso) || Number.isNaN(time.getTime())) return undefined
  const { year, month, day } = toTaipei(time)
  if (![year, month, day].every(Number.isInteger)) return undefined
  const pad = (value: number) => String(value).padStart(2, '0')
  const datetime = `${year}-${pad(month)}-${pad(day)}`
  return year === toTaipei(today).year ? { datetime, month, day } : { datetime, month, day, year }
}
