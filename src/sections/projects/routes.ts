/**
 * AnnealBridge 路線展示的三條路線，取自 examples/tsp.json 的四個城市；每列距離與可行性都由原專案驗證器回讀。
 * 建置時的元件（Exhibit.tsx）以它產生各路線的說明文字，瀏覽器端的 tour.ts 以它繪製路線。
 * 順序與展示上的三個按鈕（最佳解、繞遠路、漏一站）相同。
 */
export const routes = [
  { route: 'ABCDA', legs: [1, 2, 1, 4], total: 8, ok: true, result: 'best' },
  { route: 'ACBDA', legs: [3, 2, 5, 4], total: 14, ok: true, result: 'detour' },
  { route: 'ABCBA', legs: [1, 2, 2, 1], total: 6, ok: false, result: 'missed' },
] as const
