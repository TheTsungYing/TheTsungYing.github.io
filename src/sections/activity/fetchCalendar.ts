/**
 * 建置時向 GitHub GraphQL API 取得最近一年的貢獻日曆。只在 Node.js 執行（頁面的 frontmatter 與靜態端點）。
 * 同一次查詢供兩處使用：網站頁面取最近 27 週，GitHub 個人頁的圖（src/pages/profile/）取全部。
 *
 * - 權杖取自環境變數 GITHUB_TOKEN；帳號取自 src/data/site.ts 的 GitHub 個人連結。
 * - 只查 contributionCalendar（每日的日期、次數、等級），不查任何 repo；回傳與紀錄都不含 repo 名稱。
 * - 沒有權杖、請求失敗或回傳格式不符時回傳 undefined，並在建置紀錄印一行警告。建置照常完成，頁面不輸出這一塊，個人頁的圖輸出空格。
 * - 範圍是 GitHub 預設的最近一年，週的切法以 GitHub 回傳為準；最後一週只到建置當天。
 */
import { site } from '../../data/site'
import type { ContributionCalendar, ContributionLevel } from './calendar'
import { columnCount, isValidCalendar, parseIsoDate, startWeekday } from './calendar'

/** 網站頁面顯示的週數。 */
const PAGE_WEEKS = 27
/** 一年最多橫跨的週數（頭尾各有一個不完整的週）。 */
const MAX_WEEKS = 54
const ENDPOINT = 'https://api.github.com/graphql'
const TIMEOUT_MS = 15_000

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks {
          contributionDays { date contributionCount contributionLevel weekday }
        }
      }
    }
  }
}`

const LEVELS: Record<string, ContributionLevel> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
}

class CalendarError extends Error {}

function githubLogin() {
  const profile = site.profiles.find((link) => link.label === 'GitHub')
  if (!profile) throw new CalendarError('site.ts 沒有 GitHub 個人連結')
  const url = new URL(profile.href)
  const login = url.pathname.split('/').filter(Boolean)[0] ?? ''
  if (url.hostname !== 'github.com' || !/^[A-Za-z0-9-]{1,39}$/.test(login)) {
    throw new CalendarError('無法從 GitHub 個人連結取得帳號')
  }
  return login
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** 取出巢狀欄位；任何一層不是物件時回傳 undefined。 */
function dig(value: unknown, ...keys: string[]): unknown {
  let current = value
  for (const key of keys) {
    if (!isRecord(current)) return undefined
    current = current[key]
  }
  return current
}

/** 把 GitHub 的回應轉成日曆；格式不符時丟出 CalendarError。 */
function toCalendar(body: unknown): ContributionCalendar {
  const weeks = dig(body, 'data', 'user', 'contributionsCollection', 'contributionCalendar', 'weeks')
  if (!Array.isArray(weeks) || weeks.length < PAGE_WEEKS) throw new CalendarError('回傳的週數不足或格式不符')
  const year = weeks.slice(-MAX_WEEKS)
  const days = year.flatMap((week: unknown) => {
    const list = dig(week, 'contributionDays')
    if (!Array.isArray(list)) throw new CalendarError('回傳的每日資料格式不符')
    return list as unknown[]
  })
  const counts: number[] = []
  const levels: ContributionLevel[] = []
  let previous = Number.NaN
  days.forEach((day, index) => {
    const date = dig(day, 'date')
    const count = dig(day, 'contributionCount')
    const level = dig(day, 'contributionLevel')
    const weekday = dig(day, 'weekday')
    const time = typeof date === 'string' ? parseIsoDate(date) : Number.NaN
    if (
      !Number.isFinite(time) ||
      typeof count !== 'number' ||
      typeof level !== 'string' ||
      !(level in LEVELS) ||
      new Date(time).getUTCDay() !== weekday ||
      (index > 0 && time - previous !== 86_400_000)
    ) {
      throw new CalendarError('回傳的每日資料格式不符或日期不連續')
    }
    previous = time
    counts.push(count)
    levels.push(LEVELS[level])
  })
  const calendar: ContributionCalendar = { start: String(dig(days[0], 'date')), counts, levels }
  if (!isValidCalendar(calendar)) throw new CalendarError('回傳的次數或等級不一致')
  if (columnCount(calendar) !== year.length) throw new CalendarError('回傳的週不是從星期日開始')
  return calendar
}

/** 日曆的最後幾週，從完整的一週開始。 */
function lastWeeks(calendar: ContributionCalendar, weeks: number): ContributionCalendar {
  const skipped = Math.max(0, (columnCount(calendar) - weeks) * 7 - startWeekday(calendar))
  return {
    start: new Date(parseIsoDate(calendar.start) + skipped * 86_400_000).toISOString().slice(0, 10),
    counts: calendar.counts.slice(skipped),
    levels: calendar.levels.slice(skipped),
  }
}

async function request(token: string): Promise<ContributionCalendar> {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'portfolio-site-build',
    },
    body: JSON.stringify({ query: QUERY, variables: { login: githubLogin() } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new CalendarError(`GitHub API 回應 HTTP ${response.status}`)
  const body: unknown = await response.json()
  // GraphQL 的錯誤訊息不印出內容，只說明有錯誤。
  if (Array.isArray(dig(body, 'errors'))) throw new CalendarError('GitHub API 回傳錯誤')
  return toCalendar(body)
}

let pending: Promise<ContributionCalendar | undefined> | undefined

/** 取得最近一年的貢獻日曆；同一次建置只查詢一次。失敗時回傳 undefined。 */
export function loadContributionYear(): Promise<ContributionCalendar | undefined> {
  pending ??= (async () => {
    const token = process.env.GITHUB_TOKEN?.trim()
    if (!token) {
      console.warn('[activity] 沒有設定 GITHUB_TOKEN，頁面略過 GitHub 貢獻格子，個人頁的圖輸出空格。')
      return undefined
    }
    try {
      return await request(token)
    } catch (error) {
      const reason =
        error instanceof CalendarError
          ? error.message
          : error instanceof Error && error.name === 'TimeoutError'
            ? '請求逾時'
            : '請求失敗'
      console.warn(`[activity] 無法取得 GitHub 貢獻日曆（${reason}），頁面略過 GitHub 貢獻格子，個人頁的圖輸出空格。`)
      return undefined
    }
  })()
  return pending
}

/** 取得網站頁面用的最近 27 週；與 loadContributionYear 共用同一次查詢。失敗時回傳 undefined。 */
export async function loadContributionCalendar(): Promise<ContributionCalendar | undefined> {
  const year = await loadContributionYear()
  return year && lastWeeks(year, PAGE_WEEKS)
}
