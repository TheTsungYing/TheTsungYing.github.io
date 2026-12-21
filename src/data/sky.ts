/**
 * 首頁天空的行星與星座名稱（草稿，待擁有者審定）。只是畫面上的裝飾標示，對輔助技術隱藏。
 *
 * 瀏覽器端只有延後載入的星空模組（src/sections/hero/stars.ts）匯入這個檔案；一開始就載入的程式不匯入它。
 * 「播放今晚」按鈕的文字由 Horizon.astro 在建置時寫進 HTML。
 * 星座的鍵是 IAU 的三字母縮寫，必須與星表檔案（scripts/build-stars.mjs 的 figures）一致。
 */

export const planetNames = {
  Mercury: '水星',
  Venus: '金星',
  Mars: '火星',
  Jupiter: '木星',
  Saturn: '土星',
} as const

export const constellationNames = {
  Ori: '獵戶座',
  CMa: '大犬座',
  CMi: '小犬座',
  Tau: '金牛座',
  Gem: '雙子座',
  Aur: '御夫座',
  Per: '英仙座',
  Ari: '白羊座',
  Cnc: '巨蟹座',
  Leo: '獅子座',
  Vir: '室女座',
  Boo: '牧夫座',
  Crv: '烏鴉座',
  Lib: '天秤座',
  Sco: '天蠍座',
  Sgr: '人馬座',
  Oph: '蛇夫座',
  Her: '武仙座',
  CrB: '北冕座',
  Lyr: '天琴座',
  Cyg: '天鵝座',
  Aql: '天鷹座',
  Del: '海豚座',
  Cru: '南十字座',
  UMa: '大熊座',
  Cas: '仙后座',
  Peg: '飛馬座',
  And: '仙女座',
} as const

/**
 * 首頁天空的深空天體名稱（草稿，待擁有者審定）。鍵與 src/sections/hero/stars.ts 的 deepSky 清單一致，
 * 位置、亮度與大小的出處寫在那裡。
 */
export const deepSkyNames = {
  M31: '仙女座星系',
  M42: '獵戶座大星雲',
  M45: '昴宿星團',
  M44: '鬼宿星團',
  DoubleCluster: '英仙座雙星團',
  M8: '礁湖星雲',
  M7: '托勒密星團',
  OmegaCen: '半人馬座 ω 星團',
  M13: '武仙座大星團',
} as const

/** 首頁天空左下角「播放今晚」按鈕：按鈕文字、播放前與播放中的 aria-label。播放中的按鈕文字是播到的時刻。 */
export const tonightLabels = {
  label: '播放今晚',
  play: '播放今晚的星空',
  pause: '暫停',
} as const

/** 首頁觀測面板底部的說明，說明哪些依真實位置繪製、哪些為示意；由 Horizon.astro 在建置時寫進 HTML。 */
export const skyNote = '升落依標準大氣折射與日月上緣估算，軌跡可跨日。星、行星與銀河依真實位置繪製；地球弧面、日月與深空天體的大小為示意。'

// 執行時才切換的幾組文字先各自定義，再組成 skyPanelText 與 skyScriptText。兩者只引用這些常數、不讀取屬性，
// 沒有用到時打包工具才能整段省略（延後載入的星空模組也匯入這個檔案）。
const toggle = { show: '顯示星空控制', hide: '收起星空控制' } as const
const clock = { home: '台中', away: '所在地', deviceZone: '裝置時區', adjust: '，調整時間' } as const
const paths = { open: '探索軌跡', close: '收起軌跡' } as const
const play = { play: '播放一天', pause: '暫停' } as const
const motion = { pause: '暫停背景', play: '播放背景' } as const
const locate = {
  home: '使用所在地',
  back: '回到台中',
  busy: '定位中…',
  unsupported: '瀏覽器不支援定位，仍使用台中。',
  located: '已依所在地重新計算，時間採用裝置時區。',
  failed: '無法取得位置，仍使用台中。',
} as const
const status = { below: '地平線下', outside: '視野外', partial: '部分露出', zenith: '接近天頂', above: '地平線上' } as const
const position = { azimuth: '方位 ', apparent: '中心視高度 ', geometric: '幾何高度 ', lit: '受光 ' } as const
/**
 * controls.ts 組字用的樣板與分隔：`{名稱}` 由程式代入。zone 是觀測面板底部的時區（place 為地點或「裝置時區」，
 * offset 如「+08:00」）；clock 是時間按鈕的 aria-label，後面接 `clock.adjust`；separator 分隔位置讀數的各項。
 */
const format = { zone: '{place} UTC{offset}', clock: '{place} {date} {time}', separator: '　' } as const

/**
 * 首頁天空控制與觀測面板的介面文字。Horizon.astro 與 SiteHeader.tsx 在建置時寫進 HTML；
 * 執行時才會切換的文字（`skyScriptText` 列出的幾組）由 Horizon.astro 以 JSON 寫進 #horizon 的 data-text，
 * controls.ts 從那裡讀取，一開始就載入的程式因此不匯入這個檔案。
 */
export const skyPanelText = {
  /** 頁首切換星空控制的按鈕：title 與 aria-label。 */
  toggle,
  /** 台灣位置圖。 */
  map: {
    pin: '台中觀測點，切換台灣位置圖',
    title: '台灣',
    north: '北 ↑',
    close: '×',
    closeLabel: '收起台灣位置圖',
    image: '北朝上的台灣海岸線，圓點是台中觀測點',
    place: '台中',
    coordinates: '24.15° N　120.68° E',
  },
  /** 天空左右兩側的方位。 */
  bearings: { east: '東', west: '西' },
  /** 時間按鈕：地點、時區，以及接在「地點 日期 時刻」後面的 aria-label 結尾。 */
  clock,
  paths,
  /** 播放一天的按鈕的 aria-label。 */
  play,
  range: '調整觀測時間',
  ticks: ['00', '06', '12', '18', '24'],
  date: '觀測日期',
  time: '觀測時間',
  live: '現在',
  /** 暫停背景的按鈕：背景動畫進行中與暫停時的文字。 */
  motion,
  locate,
  sunrise: { label: '日出', title: '所選日期日出後的第一個整分' },
  sunset: { label: '日落', title: '所選日期日落前的最後一個整分' },
  /** 預設場景：按鈕文字與台灣時間。第一個排在日出與日落之間，其餘排在日落之後。 */
  scenes: [
    { label: '日月同框', at: '2026-12-14T16:50' },
    { label: '近滿月', at: '2026-12-24T20:50' },
    { label: '月亮 22:35', at: '2026-12-22T22:35' },
    { label: '夏季午後', at: '2026-06-21T16:50' },
  ],
  heading: '朝南 · 地平線 260°',
  sun: '太陽',
  moon: '月亮',
  /** 太陽與月亮的狀態與位置讀數。位置的標籤後面直接接數值，所以結尾留一個空格。 */
  status,
  position,
  credits: '素材與授權',
} as const

/** controls.ts 執行時需要的文字，Horizon.astro 以 JSON 寫進 #horizon 的 data-text。 */
export const skyScriptText = { toggle, clock, paths, play, motion, locate, status, position, format } as const

export type SkyScriptText = typeof skyScriptText
