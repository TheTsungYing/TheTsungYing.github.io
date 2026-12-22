/** 主要專案的展示介面。專案介紹、決策與出處沿用 projects.ts。 */
export const collection = {
  title: '主要專案',
  focus: '我在意的三件事',
  /** 「我在意的三件事」每一項前面的測試結果標記（裝飾，對輔助技術隱藏）。 */
  pass: 'PASS',
  /** 專案細節底部列出這個專案對應「我在意的三件事」哪幾項的標籤。 */
  cares: '我在意的：',
  related: '相關專案',
  detail: '完整專案細節',
  collapse: '收合專案',
  /** 完整專案細節裡的單行安裝指令（projects.ts 的 install）：小節標題、複製按鈕與複製後的回饋。 */
  install: '自己裝來試試',
  copy: '複製',
  copyLabel: (name: string) => `複製 ${name} 的指令`,
  copied: '已複製',
  copyFailed: '請手動複製',
  collapseLabel: (name: string) => `收合 ${name} 專案`,
}
/**
 * 主要專案標語下方的狀態列。日期與檢查結果於建置時向 GitHub 取得（src/sections/projects/fetchStatus.ts），
 * 這裡只放文字。項目之間的斜線與檢查前的小圓點是裝飾，由樣式產生。
 */
export const statusCopy = {
  /** 狀態列整體的名稱，供輔助技術使用。 */
  label: '專案狀態',
  passed: '自動檢查通過',
  failed: '自動檢查未通過',
  /** 後面接日期，例如「最近更新 12/17」。 */
  updated: '最近更新',
  released: '最新發佈',
  /** 狀態列的日期，皆不補零；`year` 只在年份與建置當天不同時提供。 */
  date: (month: number, day: number, year?: number) =>
    year === undefined ? `${month}/${day}` : `${year}/${month}/${day}`,
} as const
export const tourCopy = {
  stage: '路線示意',
  replay: '重播路線',
  title: '四座城市的最短路線',
  help: '每座城市只去一次，再回到起點 A。',
  compare: '比較路線',
  best: '最佳解',
  detour: '繞遠路',
  missed: '漏一站',
  distance: '總距離',
  sample: '查看範例 JSON',
  /** 地圖上提示可以自己排路線；`redo` 在自己排的時候取代「重播路線」。 */
  hint: '點城市，自己排一條',
  redo: '重新排',
  /** 地圖上四座城市的按鈕：整組的名稱與每一個的名稱。 */
  cities: '自己排路線',
  goTo: (city: string) => `前往 ${city}`,
} as const
export const clipCopy = {
  width: '外尺寸',
  diameter: '線座直徑',
  opening: '入口縫寬',
  stage: 'STEP 回讀',
  modelAlt: '桌邊集線座立體模型，可拖曳或用方向鍵旋轉，按 Home 鍵回復視角',
  drag: '拖曳旋轉',
  reset: '重設視角',
  title: '桌邊集線座',
  help: '選擇量測項目，查看對應位置。',
  sizes: 'STEP 量測位置',
  /** 量測按鈕數值後面的單位。 */
  unit: 'mm',
} as const
export const cacheCopy = {
  stage: '模擬倒數',
  remaining: '預估剩餘',
  away: '已離開',
  replay: '重播',
  title: '快取還在嗎？',
  help: '選擇情境，立即快轉到下一則訊息。',
  group: '選擇快取情境',
  three: '離開 3 分鐘',
  six: '離開 6 分鐘',
  miss: '快取失效',
  advanced: '進階模擬',
  idle: '閒置時間',
  zeroMark: '0 分',
  twoMark: '2 分',
  fourMark: '4 分',
  sixMark: '6 分',
  next: '下一次請求的模擬結果',
  hit: '命中 99%',
  missed: '未命中',
  lifetime: '請求後的預估效期',
  reads: '快取讀取',
  writes: '快取寫入',
} as const
export const tankCopy = {
  posterAlt: 'BettaByte 的藍色鬥魚游過沉木與水草',
  videoAlt: '鬥魚在水族箱中游動的 8 秒無聲預覽',
  film: '實機錄影',
  title: '逗一下鬥魚',
  help: '在水面投下飼料，或輕敲玻璃。看看牠察覺了什麼，又決定往哪裡游。',
  enter: '進入互動水族箱',
  note: '按下後才會載入 3D 模型',
  gallery: '查看專案原始截圖',
  day: '白天',
  dusk: '黃昏',
  night: '夜晚',
  question: '牠會怎麼反應？',
  hint: '試著餵食或輕敲玻璃，觀察鬥魚的反應。',
  feed: '餵食',
  tap: '輕敲玻璃',
  behavior: '目前行為',
  ready: '準備中',
  sense: '感知',
  waiting: '等待啟動',
  reset: '重新開始',
  back: '返回短片預覽',
} as const

/**
 * AnnealBridge 路線展示執行時才顯示的文字：檢查結果、自己排路線時的提示，以及整條路線的說明（SVG 的替代文字）。
 * Exhibit.tsx 在建置時寫進展示的 data-text，瀏覽器端的 tour.ts 依 routes.ts 的檢查結果填入 `{名稱}`。
 */
export const routeResults = {
  best: '窮舉確認，符合全部限制。',
  /** 訪客自己排出與最佳解一樣短的路線。 */
  matched: '跟最佳解一樣短，驗證通過。',
  detour: '符合限制，比最佳解多走 {extra}。',
  missed: '重複經過 {again}，漏掉 {missing}，驗證未通過。',
  early: '太早回到 A，漏掉 {missing}，驗證未通過。',
  start: '從 A 出發，點下一座要去的城市。',
  /** 還要點幾座城市；剩最後一座時用 `last`，點完會自動回到 A。 */
  left: '再點 {count} 座城市。',
  last: '再點 1 座城市，就回到 A。',
  describe: '{route}，各段距離 {legs}，總距離 {total}',
  /** 組字用的連接詞：路線的城市之間、各段距離之間、漏掉的城市之間。 */
  joins: { route: ' 到 ', legs: '、', cities: '、' },
} as const
/** AI CAD Workshop 無法顯示 3D 時的替代圖與說明；Exhibit.tsx 在建置時寫進展示的 data-text。 */
export const clipFallback = { alt: '桌邊集線座的交付預覽圖', note: '交付預覽圖與 STEP 回讀尺寸' }
/**
 * claude-cache-bar 展示執行時才顯示的文字。Exhibit.tsx 在建置時以 JSON 寫進展示的 data-text，
 * 瀏覽器端的 cache.ts 讀取；帶數值的句子是樣板，`{名稱}` 由 cache.ts 填入。
 */
export const cacheResult = {
  labels: { fresh: '預估有效', warn: '即將到期', alert: '到期警示', expired: '預估到期' },
  /**
   * 離開的時間。`{minutes}` 是分鐘數；不足一分鐘的部分以 `{seconds}`（不補零）或 `{ss}`（補成兩位）表示。
   * 整分鐘用 `whole`，其餘用 `mixed`。
   */
  duration: { whole: '{minutes} 分鐘', mixed: '{minutes} 分 {ss} 秒' },
  /**
   * 滑桿給輔助技術讀的離開時間，單位完整拼寫並分單複數。
   * 整分鐘用 `whole`，其餘用 `mixed`，其中 `{rest}` 是 `seconds` 填好的秒數。
   */
  spokenDuration: {
    whole: { one: '{minutes} 分鐘', other: '{minutes} 分鐘' },
    mixed: { one: '{minutes} 分 {rest}', other: '{minutes} 分 {rest}' },
    seconds: { one: '{ss} 秒', other: '{ss} 秒' },
  },
  /** 快取讀取與寫入量，`{count}` 已加上千分位。 */
  tokens: '{count} tokens',
  rewrite: '快取失效，需要重寫',
  extended: '仍然命中，改估 1 小時',
  hit: '命中快取，沿用舊內容',
  missAfterSix: '同樣離開 6 分鐘，這次沒讀到快取。先前的內容需要重新寫入。',
  missAfterTimeout: '這次沒讀到快取。先前的內容需要重新寫入。',
  miss: '這次沒有讀到快取，需要重新寫入。只看閒置時間還無法確定原因。',
  extendedNote: '超過原估的 5 分鐘，仍能讀到大部分舊內容。外掛因此延長預估效期。',
  boundary: '仍在 5 分鐘到期前後的緩衝時間內，外掛先保留原估時間。',
  hitNote: '這次可以從快取讀取先前的對話，只需寫入新增的內容。',
  hour: '1 小時',
  defaultTtl: '5 分鐘',
  running: '快轉中…',
  intro: '外掛先以 5 分鐘估計快取能保留多久。',
}
/**
 * BettaByte 水族箱執行時才顯示的文字：魚的行為（鍵是模擬回報的行為代號）與水族箱狀態。
 * Exhibit.tsx 在建置時寫進展示的 data-text；`tankState.alt` 在建置時套用到三張原始截圖，瀏覽器端不執行。
 */
export const fishBehavior: Record<string, string> = {
  explore: '探索環境',
  hover: '原地懸停',
  look: '轉頭觀察',
  dash: '快速游動',
  rest: '停下休息',
  watch: '注視游標',
  investigate: '靠近查看',
  wary: '保持距離',
  surface: '浮上換氣',
  eat: '前往進食',
  forage: '四處覓食',
  sleep: '睡眠',
  hide: '躲藏',
  beg: '討食',
  nest: '築泡巢',
  startle: '受驚閃避',
}
export const tankState = {
  panorama: '全景',
  closeup: '近看',
  tapped: '感覺到敲擊',
  food: '發現飼料',
  seen: '看見游標',
  felt: '側線感到動靜',
  nothing: '未察覺刺激',
  observing: '觀察中',
  replay: '重播短片',
  play: '播放短片',
  pause: '暫停短片',
  resume: '繼續',
  stop: '暫停',
  unsupported: '無法使用 3D，仍可觀看短片和原始截圖。',
  failed: '水族箱載入失敗，請稍後再試。',
  preparing: '正在準備水族箱…',
  loading: '正在載入 3D 模型',
  liveAlt: '鬥魚即時模擬。可使用餵食及輕敲玻璃按鈕互動。',
  full: '水中還有飼料',
  fed: '已投下飼料',
  tap: '已輕敲玻璃',
  reset: '已回到初始狀態',
  alt: (scene: string) => `BettaByte ${scene}水族箱原始截圖`,
}
