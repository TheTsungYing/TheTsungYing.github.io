/**
 * 終端機的 `sky`、`moon` 與 `date` 的天空時刻。terminal.ts 在第一次用到時才動態載入這個模組。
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
import type { Sky } from '../hero/controls'
import { minute, nightSpan, scene, taichung, viewport } from '../hero/sky'

/** 夜晚選在入夜（太陽低於 −12°）到黎明之間的這個位置。 */
const NIGHT_AT = 0.3
/** 太陽高於這個高度時流星太淡，看不出來：流星在 −8° 到 −12° 之間淡入（sky.frag 的 moving）。 */
const METEOR_SUN = -10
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
  | { readonly kind: 'unavailable' | 'noNight' | 'now' | 'unreadable' | 'still' | 'bright' }
  | { readonly kind: 'moved'; readonly stamp: string; readonly atTaichung: boolean }
  | { readonly kind: 'outside'; readonly from: string; readonly to: string }
  | { readonly kind: 'meteor'; readonly play: () => void }

/** 首頁天空所選的時刻。跟著現在走時直接讀時鐘：天空捲出畫面後就停止更新 `instant`，頁尾開的終端機會拿到舊時刻。 */
const shownInstant = (sky: Sky) => (sky.live() ? new Date() : sky.instant())

/** 觀測面板的日期與時間欄位；天空還沒啟動或無法使用時沒有。 */
function panel() {
  const sky = activeSky()
  const date = document.querySelector<HTMLInputElement>('#horizon #when')
  const time = document.querySelector<HTMLInputElement>('#horizon #at')
  return sky?.ready() && date && time ? { sky, date, time } : undefined
}

/** 填入觀測面板的日期與時間並送出，等同手動調整。 */
function move({ date, time }: NonNullable<ReturnType<typeof panel>>, stamp: string, atTaichung: boolean): SkyReply {
  date.value = stamp.slice(0, 10)
  time.value = stamp.slice(11)
  time.dispatchEvent(new Event('change'))
  return { kind: 'moved', stamp: stamp.replace('T', ' '), atTaichung }
}

/** 把首頁天空調到今晚的深夜。 */
export function skyNight(): SkyReply {
  const controls = panel()
  if (!controls) return { kind: 'unavailable' }
  const site = controls.sky.site()
  const span = tonight(site)
  if (!span) return { kind: 'noNight' }
  const atTaichung = site === taichung
  const stamp = localStamp(new Date(Math.round(span.night(NIGHT_AT) / minute) * minute), atTaichung)
  return move(controls, stamp, atTaichung)
}

/** 把 `年-月-日` 或 `月/日`（今年）讀成 YYYY-MM-DD；看不懂或沒有那一天時為 undefined。分隔符號與 `ghost goto` 一樣接受 / . -。 */
function readDay(text: string, year: string) {
  const match = /^(?:(\d{4})[/.-])?(\d{1,2})[/.-](\d{1,2})$/.exec(text)
  if (!match) return undefined
  const day = [match[1] ?? year, match[2].padStart(2, '0'), match[3].padStart(2, '0')].join('-')
  const moment = new Date(day + 'T00:00:00Z')
  return Number.isFinite(+moment) && moment.toISOString().slice(0, 10) === day ? day : undefined
}

/** 把首頁天空切到某一天，時刻維持天空目前顯示的時刻。範圍以觀測面板日期欄位的 min、max 為準。 */
export function skyOn(text: string): SkyReply {
  const controls = panel()
  if (!controls) return { kind: 'unavailable' }
  const { sky, date } = controls
  const atTaichung = sky.site() === taichung
  const day = readDay(text, localStamp(new Date(), atTaichung).slice(0, 4))
  if (!day) return { kind: 'unreadable' }
  if (day < date.min || day > date.max) return { kind: 'outside', from: date.min, to: date.max }
  const stamp = day + localStamp(shownInstant(sky), atTaichung).slice(10)
  // 裝置時區的日光節約開始那天可能沒有這個時刻，先換成實際存在的時刻，面板才不會退回原本的日期。
  return move(controls, atTaichung ? stamp : localStamp(new Date(stamp), false), atTaichung)
}

/** 看不看得到流星；看得到時由終端機在首頁回到畫面後呼叫 `play`。 */
export function skyMeteor(): SkyReply {
  const sky = activeSky()
  if (!sky?.ready()) return { kind: 'unavailable' }
  if (sky.still()) return { kind: 'still' }
  if (scene(shownInstant(sky), sky.site(), viewport(320)).sun.alt > METEOR_SUN) return { kind: 'bright' }
  return { kind: 'meteor', play: sky.meteor }
}

/** 首頁天空正在顯示別的時刻時，那個時刻與地點；跟著現在走或天空無法使用時為 undefined。 */
export function skyElsewhen() {
  const sky = activeSky()
  if (!sky?.ready() || sky.live()) return undefined
  const atTaichung = sky.site() === taichung
  return { stamp: localStamp(sky.instant(), atTaichung).replace('T', ' '), atTaichung }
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
  const instant = shownInstant(sky)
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
