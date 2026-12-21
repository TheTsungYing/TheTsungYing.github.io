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
