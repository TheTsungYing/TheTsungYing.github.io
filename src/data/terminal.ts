/**
 * 隱藏的終端機：頁尾的 `>_` 按鈕與按 `/`、`` ` `` 開啟的那一個。
 *
 * 介面文字與每個指令的回應都在這裡（草稿，待擁有者審定）。瀏覽器端的 src/sections/terminal/terminal.ts
 * 第一次開啟時才動態載入這個檔案；頁尾按鈕的名稱由 SiteFooter 於建置時取用。
 * 回應一律以純文字輸出；訪客輸入的內容出現在回應裡時也是純文字。
 */
import type { ProjectSlug } from './projects'
import { site } from './site'

const user = 'visitor'
const host = 'tsungying'

/** `ls` 列出的資料夾：`site.sectionPaths` 去掉 `~/`。`id` 是頁面上該區塊的 id。 */
const sections = Object.entries(site.sectionPaths).map(([id, path]) => ({
  id,
  name: path.replace(/^~\//, ''),
}))

export const terminal = {
  /** 頁尾按鈕的 aria-label 與終端機視窗的無障礙名稱。 */
  openLabel: '開啟終端機',
  name: '終端機',
  closeLabel: '關閉終端機',
  inputLabel: '輸入指令',
  /** 標題列與提示字元。 */
  title: `${user}@${host}: ~`,
  prompt: `${user}@${host}:~$`,
  sections,
  /** `ls` 列出的檔案。 */
  file: 'ghost.txt',
  /** `feed` 前往的專案。 */
  feedProject: 'bettabyte' satisfies ProjectSlug,

  welcome: ['你找到了。指令不多，但每一個都是真的能用的。', '輸入 help 看看有什麼，Esc 或 exit 離開。'],

  help: {
    heading: '可以用的指令：',
    rows: [
      ['help', '列出指令（就是這個）'],
      ['ls', '看看這裡有什麼'],
      ['cd <區塊>', '前往那一區；cd ~ 回到最上面'],
      ['whoami', '你是誰，順便介紹我'],
      ['cat ghost.txt', '幽靈的自我介紹'],
      ['ghost', '叫幽靈出來'],
      ['feed', '去魚缸'],
      ['git log', '本站提交的結尾'],
      ['clear', '清除畫面'],
      ['exit', '關閉終端機'],
    ],
    footer: '↑ ↓ 叫出剛剛打過的指令，Tab 補完名稱。',
  },

  ls: {
    /** `ls projects` 列出四個主要專案；其他區塊沒有可列的東西。 */
    noFiles: (name: string) => `${name} 裡只有畫面，沒有檔案。cd 過去看吧。`,
    missing: (path: string) => `ls: cannot access '${path}': No such file or directory`,
  },

  cd: {
    missing: (path: string) => `cd: ${path}: No such file or directory`,
    notDirectory: (path: string) => `cd: ${path}: Not a directory`,
    outside: 'cd: 再往外是我的硬碟，不開放參觀。',
    tooMany: 'cd: too many arguments',
  },

  whoami: [
    user,
    `（你是訪客。這裡的主人是 ${site.name}，${site.role}：${site.tagline}。）`,
  ],

  cat: {
    ghost: [
      '我是住在這個網站的白色幽靈。',
      '出沒地點：首頁、AI CAD Workshop 的卡片、貢獻格子、頁尾，還有 404 頁。',
      '戳我會跳，不會咬人。',
    ],
    noFile: 'cat: 要給我一個檔名，例如 cat ghost.txt',
    missing: (path: string) => `cat: ${path}: No such file or directory`,
    directory: (path: string) => `cat: ${path}: Is a directory`,
  },

  /** 幽靈從終端機視窗的下緣探出頭再縮回去；這一行給看不到畫面的人。 */
  ghost: '（幽靈從視窗下緣探出頭，看了你一眼，又縮回去了。）',

  feed: '往魚缸出發。飼料要你自己撒，3D 水族箱點進去才會開。',

  git: {
    /** 接在 `site.footerNote` 的兩行之前與之後。 */
    head: 'HEAD -> main',
    tail: '（完整的歷史在本站原始碼的 repo，這裡只給你看結尾。）',
    footer: site.footerNote,
    other: 'git: 這裡只有 git log，其他的請到 GitHub。',
  },

  pwd: `/home/${user}`,

  sudo: `${user} 不在 sudoers 名單裡。這件事會被回報給幽靈。`,
  rm: 'rm: 這裡是靜態網站，刪掉之後重新整理又會回來。',
  unknown: (command: string) => `${command}: command not found（打 help 看看有什麼）`,
} as const
