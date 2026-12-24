import type { APIRoute, GetStaticPaths } from 'astro'
import type { ThemeName } from '../../profile/pixelArt'
import { contentFor } from '../../data/content'
import { renderContributions } from '../../profile/contributions'
import { themes } from '../../profile/pixelArt'
import { dayAt, totalOf } from '../../sections/activity/calendar'
import { loadContributionYear } from '../../sections/activity/fetchCalendar'

/**
 * 建置時輸出 `dist/profile/contributions-dark.svg` 與 `contributions-light.svg`：GitHub 個人頁 README 引用的貢獻格子動畫。
 * 個人頁以網址引用這兩個檔案，改名時 README 也要跟著改。取不到貢獻日曆時照樣輸出，格子全部是空格。
 */
export const getStaticPaths = (() =>
  Object.keys(themes).map((theme) => ({ params: { theme } }))) satisfies GetStaticPaths

export const GET: APIRoute = async ({ params }) => {
  const { activity, site } = contentFor('en')
  const calendar = await loadContributionYear()
  const title = calendar
    ? activity.activityCopy.alt(
        calendar.start,
        dayAt(calendar, calendar.counts.length - 1).iso,
        totalOf(calendar).toLocaleString('en-US'),
      )
    : site.tagline
  return new Response(renderContributions(params.theme as ThemeName, calendar, title), {
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' },
  })
}
