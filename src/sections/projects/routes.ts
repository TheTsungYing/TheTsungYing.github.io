/**
 * AnnealBridge 路線展示的資料與檢查規則，距離取自該專案 examples/tsp.json 的四個城市。
 * 建置時的元件（Exhibit.tsx）以它放置城市按鈕，瀏覽器端的 tour.ts 以它繪製路線、檢查訪客自己排的路線。
 *
 * 規則與範例的限制相同：每座城市只去一次，再回到起點 A。訪客排得出來的每一條路線（21 條）
 * 都以原專案的驗證器比對過可行性與總距離。
 */
export type City = 'A' | 'B' | 'C' | 'D'

/** 城市在地圖上的位置，以舞台寬高的比例表示。 */
export const places: Record<City, readonly [number, number]> = {
  A: [0.185, 0.643],
  B: [0.35, 0.218],
  C: [0.801, 0.32],
  D: [0.681, 0.768],
}
export const cities = Object.keys(places) as City[]

/** 兩座城市之間的距離，兩個方向相同；鍵的字母依順序排列。 */
export const distances: Readonly<Record<string, number>> = { AB: 1, AC: 3, AD: 4, BC: 2, BD: 5, CD: 1 }
/** 一段路的鍵，與方向無關。 */
export const road = (from: City, to: City) => (from < to ? from + to : to + from)

/** 展示的三條路線，順序與按鈕（最佳解、繞遠路、漏一站）相同。最佳解由原專案窮舉確認。 */
export const routes: readonly (readonly City[])[] = [
  ['A', 'B', 'C', 'D', 'A'],
  ['A', 'C', 'B', 'D', 'A'],
  ['A', 'B', 'C', 'B', 'A'],
]

/** 檢查一條路線。還沒回到起點時 `done` 為 false，此時只有各段距離與目前總和有意義。 */
export function check(route: readonly City[]) {
  const legs = route.slice(1).map((city, i) => distances[road(route[i], city)])
  const done = route.length > 1 && route[route.length - 1] === 'A'
  const missing = cities.filter((city) => !route.includes(city))
  const again = cities.filter((city) => city !== 'A' && route.indexOf(city) !== route.lastIndexOf(city))
  return {
    legs,
    total: legs.reduce((sum, leg) => sum + leg, 0),
    done,
    missing,
    again,
    ok: done && missing.length === 0 && again.length === 0,
  }
}
/** 最佳解的總距離。 */
export const shortest = check(routes[0]).total

/**
 * 訪客點了一座城市之後的路線。點三座城市後自動回到起點；中途點 A 就是提早回去。
 * 路線已經排完時從 A 重新開始；點目前所在的城市沒有作用，回傳原本的路線。
 */
export function visit(route: readonly City[], city: City): readonly City[] {
  const from: readonly City[] = check(route).done ? ['A'] : route
  if (from[from.length - 1] === city) return from
  const next = [...from, city]
  return next.length === cities.length && city !== 'A' ? [...next, 'A'] : next
}
