/**
 * 終端機的 `sky` 與 `moon`。terminal.ts 在第一次用到時才動態載入這個模組。
 *
 * 不另寫一套天空：
 * - 時間一律交給首頁觀測工具既有的控制（`#when`、`#at` 的 change 與「現在」按鈕），規則與手動操作相同。
 * - 時刻與地點取自首頁天空本身（controls.ts 的 `activeSky()`）；夜晚的範圍用首頁同一個 `nightSpan()`。
 *   月相與升落用 sky.ts 的 `scene()` 與 Astronomy Engine 的 `SearchRiseSet`，日出日落的取整方式與觀測面板的
 *   「日出」「日落」按鈕相同。
 * 這些模組已由首頁載入，打包時共用同一份，不會再下載一次。
 */
import type { Observer } from 'astronomy-engine'
import { Body, SearchAltitude, SearchRiseSet } from 'astronomy-engine'
import { activeSky } from '../hero/controls'
import { minute, nightSpan, scene, taichung, viewport } from '../hero/sky'

/** 夜晚選在入夜（太陽低於 −12°）到黎明之間的這個位置。 */
const NIGHT_AT = 0.3
const hour = 60 * minute

/**
 * 今晚的範圍，以真實的現在時間為準（不受觀測面板目前調到的時刻影響）：白天時是接下來這一夜；
 * 已經入夜時從這一夜的入夜時刻算起，連續下 `sky night` 會停在同一刻，不會一路往黎明推。
 */
function tonight(site: Observer) {
  const now = Date.now()
  const span = nightSpan(new Date(now), site)
  if (!span || span.nightfall > now) return span
  const dusk = SearchAltitude(Body.Sun, site, -1, new Date(now - 18 * hour), 1, -12)
  if (!dusk || +dusk.date > now) return span
  return nightSpan(new Date(+dusk.date - minute), site) ?? span
}

/** 某一刻在觀測地點的當地時間 YYYY-MM-DDTHH:MM：台中用 UTC+8，所在地用裝置時區（與 controls.ts 相同）。 */
function localStamp(moment: Date, atTaichung: boolean) {
  const offset = atTaichung ? 480 : -moment.getTimezoneOffset()
  return new Date(+moment + offset * minute).toISOString().slice(0, 16)
}

export type SkyReply =
  | { readonly kind: 'unavailable' | 'noNight' | 'now' }
  | { readonly kind: 'night'; readonly stamp: string; readonly atTaichung: boolean }

/** 把首頁天空調到今晚的深夜。 */
export function skyNight(): SkyReply {
  const sky = activeSky()
  const date = document.querySelector<HTMLInputElement>('#horizon #when')
  const time = document.querySelector<HTMLInputElement>('#horizon #at')
  if (!sky?.ready() || !date || !time) return { kind: 'unavailable' }
  const span = tonight(sky.site())
  if (!span) return { kind: 'noNight' }
  const atTaichung = sky.site() === taichung
  const stamp = localStamp(new Date(Math.round(span.night(NIGHT_AT) / minute) * minute), atTaichung)
  date.value = stamp.slice(0, 10)
  time.value = stamp.slice(11)
  time.dispatchEvent(new Event('change'))
  return { kind: 'night', stamp: stamp.replace('T', ' '), atTaichung }
}

/** 回到即時，等同按下觀測面板的「現在」。 */
export function skyNow(): SkyReply {
  const sky = activeSky()
  const live = document.querySelector<HTMLButtonElement>('#horizon #live')
  if (!sky?.ready() || !live) return { kind: 'unavailable' }
  live.click()
  return { kind: 'now' }
}

export interface Almanac {
  readonly stamp: string
  readonly atTaichung: boolean
  /** 月面受光比例 0～1，與觀測面板「受光」同一個值。 */
  readonly phase: number
  readonly waxing: boolean
  /** 當地時間 HH:MM；那一天沒有這個事件時為 undefined。 */
  readonly sunrise?: string
  readonly sunset?: string
  readonly moonrise?: string
  readonly moonset?: string
}

/** 首頁天空目前那一刻的月相，以及那一天（觀測地點的當地日期）的日月升落。 */
export function almanac(): Almanac | undefined {
  const sky = activeSky()
  if (!sky) return undefined
  // 跟著現在走時直接讀時鐘：天空捲出畫面後就停止更新 `instant`，頁尾開的終端機會拿到舊時刻。
  const instant = sky.live() ? new Date() : sky.instant()
  const site = sky.site()
  const atTaichung = site === taichung
  const view = viewport(320)
  const phase = scene(instant, site, view).phase
  const later = scene(new Date(+instant + hour), site, view).phase
  const stamp = localStamp(instant, atTaichung)
  const day = stamp.slice(0, 10)
  const midnight = atTaichung ? new Date(day + 'T00:00+08:00') : new Date(day + 'T00:00:00')
  // 只找這一個當地日期裡的事件；裝置時區有日光節約時，那一天不一定是 24 小時。
  const next = new Date(midnight)
  if (atTaichung) next.setTime(+midnight + 24 * hour)
  else next.setDate(next.getDate() + 1)
  const days = (+next - +midnight) / (24 * hour)
  const event = (body: Body.Sun | Body.Moon, direction: 1 | -1) => {
    const found = SearchRiseSet(body, site, direction, midnight, days)
    if (!found) return undefined
    // 升起取上緣已露出的那個整分，落下取上緣還在的最後一個整分。
    const round = direction === 1 ? Math.ceil : Math.floor
    return localStamp(new Date(round(+found.date / minute) * minute), atTaichung).slice(11)
  }
  return {
    stamp: stamp.replace('T', ' '),
    atTaichung,
    phase,
    waxing: later > phase,
    sunrise: event(Body.Sun, 1),
    sunset: event(Body.Sun, -1),
    moonrise: event(Body.Moon, 1),
    moonset: event(Body.Moon, -1),
  }
}
