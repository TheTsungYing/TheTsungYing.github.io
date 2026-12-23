/**
 * 隱藏的終端機：頁尾的 `>_` 按鈕與按 `/`、`` ` `` 開啟的那一個。
 *
 * 介面文字與每個指令的回應都在這裡；英文版在 en/terminal.ts。瀏覽器端的 src/sections/terminal/launcher.ts
 * 在第一次開啟時才依頁面的語言動態載入其中一份；頁尾按鈕的名稱由 SiteFooter 於建置時取用。
 * 回應一律以純文字輸出；訪客輸入的內容出現在回應裡時也是純文字。
 */
import { contactLabels, phrasing, projectLabels } from './labels'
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
  expandLabel: '展開終端機',
  inputLabel: '輸入指令',
  /** 標題列與提示字元。 */
  title: `${user}@${host}: ~`,
  prompt: `${user}@${host}:~$`,
  sections,
  /** `ls` 列出的檔案。 */
  file: 'ghost.txt',
  /**
   * `ls` 列出的另外兩個檔案，建置時由 src/seo/ 產生（llms.ts、humans.ts），`cat` 時向同源取得並原樣印出。
   * `path` 是檔案在網站上的位置，每種語言各有一份。
   */
  servedFiles: [
    { name: 'llms.txt', path: '/llms.txt' },
    { name: 'humans.txt', path: '/humans.txt' },
  ],
  /** `feed` 前往的專案。 */
  feedProject: 'bettabyte' satisfies ProjectSlug,

  welcome: ['你找到了。這裡的每一個指令都是真的能用的。', '第一次來就打 tour，帶你走一圈；help 列出全部指令，Esc 或 exit 離開。'],
  /** 觸控裝置上的第二行：導覽在那裡不能用，不提。 */
  welcomeTouch: '輸入 help 看看有什麼，Esc 或 exit 離開。',

  help: {
    heading: '可以用的指令：',
    rows: [
      ['help', '列出指令（就是這個）'],
      ['tour', '帶你親手下五個指令'],
      ['ls', '看看這裡有什麼'],
      ['cd <區塊>', '前往那一區；cd ~ 回到最上面'],
      ['whoami', '你是誰，順便介紹我'],
      ['contact', '怎麼找到我'],
      ['cat ghost.txt', '幽靈的自我介紹'],
      ['ghost', '叫幽靈出來'],
      ['feed', '去魚缸'],
      ['git log', '頁尾那兩行的出處'],
      ['man <指令>', '查那個指令怎麼用'],
      ['history', '列出打過的指令'],
      ['date', '現在的日期與時間'],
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

  /** `contact`：一句話，接著一行一個聯絡管道（標籤與信箱或網址），標籤補空白對齊。 */
  contact: {
    lead: '寫信最快，我會看。',
    rows: [
      [contactLabels.email, site.email],
      ...site.profiles.map((profile) => [profile.label, profile.href] as const),
    ] as readonly (readonly [string, string])[],
  },

  cat: {
    ghost: [
      '我是住在這個網站的白色幽靈。',
      '出沒地點：首頁、AI CAD Workshop 的卡片、貢獻格子、頁尾，還有 404 頁。',
      '戳我會跳，不會咬人。',
    ],
    noFile: 'cat: 要給我一個檔名，例如 cat ghost.txt',
    missing: (path: string) => `cat: ${path}: No such file or directory`,
    directory: (path: string) => `cat: ${path}: Is a directory`,
    /** `cat llms.txt`、`cat humans.txt` 取不到檔案時（離線、網站剛好重新部署）。 */
    notLoaded: (name: string) => `cat: ${name}: 這次沒讀到檔案，重新整理頁面再試一次。`,
  },

  /** 幽靈從終端機視窗的下緣探出頭再縮回去；這一行給看不到畫面的人。 */
  ghost: '（幽靈從視窗下緣探出頭，看了你一眼，又縮回去了。）',

  feed: '往魚缸出發。飼料要你自己撒，3D 水族箱點進去才會開。',

  git: {
    /** 接在 `site.footerNote` 的兩行之前與之後。 */
    head: 'HEAD -> main',
    tail: '（這兩行是頁尾的簽名，真正的提交紀錄在 GitHub。）',
    footer: site.footerNote,
    other: 'git: 這裡只有 git log，其他的請到 GitHub。',
  },

  pwd: `/home/${user}`,

  sudo: `${user} 不在 sudoers 名單裡。這件事會被回報給幽靈。`,
  rm: 'rm: 這裡是靜態網站，刪掉之後重新整理又會回來。',
  unknown: (command: string) => `${command}: command not found（打 help 看看有什麼）`,

  // —— F 批：追加的指令（草稿）——

  /** 需要動態載入的指令（sky、moon、ghost、cat projects/…）載入失敗時。 */
  loadFailed: '這個指令的程式沒載入成功，重新整理頁面再試一次。',

  /** 接在 `help` 原本的列表之後；`hint` 是 `help` 的最後一行。 */
  helpMore: {
    groups: [
      {
        heading: '操控網站：',
        rows: [
          ['sky night|now', '天空切到夜晚／回到現在'],
          ['sky <日期>', '天空切到那一天，時刻不變'],
          ['sky meteor', '放一顆流星'],
          ['moon', '今天的月相與日月升落'],
          ['open <專案>', '打開那個專案'],
          ['ghost goto <月/日>', '叫格子裡的幽靈飛去那天'],
          ['ghost sleep|wake', '叫它睡覺／起床'],
          ['ghost hide', '叫幽靈躲到頁面某處，換你找'],
          ['ghost hint', '找不到時，問它躲在哪一區'],
          ['flow play', '重播開發流程圖'],
        ],
      },
      {
        heading: '工程師會想打的：',
        rows: [
          ['neofetch', '這個網站的系統資訊'],
          ['cat projects/<專案>', '專案摘要、使用技術與連結'],
          ['cat llms.txt', '給 AI 讀的網站摘要'],
          ['<安裝指令>', '跟專案卡片上的一樣，就幫你複製'],
          ['test', '現場檢查這一頁'],
          ['ghostsay <文字>', '讓幽靈替你說話'],
        ],
      },
    ],
    hint: '還有幾個沒列出來的指令，找到的會記在 achievements。',
  },

  sky: {
    night: (time: string, place: string) => `天空調到 ${time}（${place}）。打 sky now 回到現在。`,
    now: '天空回到現在的時間。',
    usage: 'sky 後面接 night、now、meteor 或日期，例如 sky night、sky 12/25',
    badDate: (text: string) => `sky: 看不懂「${text}」，日期請寫成 年-月-日 或 月/日，例如 sky 2000-01-01`,
    outside: (from: string, to: string) => `天空只能調到 ${from} 到 ${to} 之間。`,
    meteor: '放了一顆流星，往名字兩側的天空看，不到一秒就沒了。',
    meteorBright: '天色太亮，看不到流星。先打 sky night 再試一次。',
    meteorStill: '減少動態效果開著，流星就不放了。',
    /** 按過觀測面板的「暫停背景」，或裝置跑不動而自動停下時。 */
    meteorPaused: '背景動畫停著，流星飛不起來。',
    unavailable: '這台瀏覽器畫不出首頁的天空（需要 WebGL 2），這個指令只好放假。',
    noNight: '這個地點最近沒有天黑，夜晚調不出來。',
  },

  /** 內容取自 `help` 的列表與各指令的用法說明，這裡只有另外兩種回應。 */
  man: {
    usage: 'man 後面接指令名稱，例如 man sky',
    missing: (name: string) => `No manual entry for ${name}`,
  },

  date: {
    /** 首頁天空不是現在的時刻時，接在日期之後；寫短一點，窄視窗停靠時也只佔一行。使用裝置所在地時，時區與上一行相同，不另外標。 */
    sky: (stamp: string, atTaichung: boolean) => `首頁天空：${stamp}${atTaichung ? '（台中）' : ''}`,
  },

  /** 地點的寫法：台中，或按過「使用所在地」之後的裝置所在地。 */
  places: {
    taichung: '台中（24.15° N，120.68° E）',
    device: '所在地（裝置時區）',
  },

  moon: {
    heading: (place: string, stamp: string) => `${place}，${stamp}`,
    phase: (name: string, percent: string) => `月相：${name}，受光 ${percent}%`,
    /** 依受光比例與盈虧命名。 */
    names: {
      new: '新月',
      waxingCrescent: '眉月',
      firstQuarter: '上弦月',
      waxingGibbous: '盈凸月',
      full: '滿月',
      waningGibbous: '虧凸月',
      lastQuarter: '下弦月',
      waningCrescent: '殘月',
    },
    rows: { sunrise: '日出', sunset: '日落', moonrise: '月出', moonset: '月落' },
    none: '這天沒有',
    note: '和首頁觀測工具同一套計算；升落依標準大氣折射與日月上緣估算。',
  },

  open: {
    usage: 'open 後面接專案名稱，例如 open annealbridge',
    going: (name: string) => `打開 ${name}。`,
    missing: (name: string) => `open: ${name}: 沒有這個專案（ls projects 看看有哪些）`,
  },

  ghostCommand: {
    usage: 'ghost 後面可以接 goto <月/日>、sleep、wake、hide、hint；只打 ghost 會在這裡探頭。',
    noGrid: '這次建置沒有貢獻格子，幽靈今天不住那裡。',
    badDate: (text: string) => `ghost: 看不懂「${text}」，日期請寫成 月/日，例如 ghost goto 12/1`,
    outside: (from: string, to: string) => `格子只有 ${from} 到 ${to}，那天不在裡面。`,
    goto: (day: string) => `幽靈飛去 ${day}。`,
    sleep: '幽靈去睡了。',
    asleep: '它已經在睡了。',
    wake: '叫醒幽靈。',
    awake: '它本來就醒著，彈了一下表示有聽到。',
    still: '減少動態效果開著，幽靈不打瞌睡，也不用叫醒。',
    hide: '幽靈躲好了，在頁面的某個角落。找到就點它，找不到打 ghost hint。',
    /** 已經躲著時再打一次 `ghost hide`。 */
    hideAgain: '幽靈換了一個地方躲。',
    hint: (path: string) => `它在 ${path}，慢慢找。`,
    notHiding: '幽靈現在沒有在躲，打 ghost hide 它才會去。',
    found: '找到幽靈了。想再玩一次就打 ghost hide。',
    /** 躲在頁面上的幽靈：按鈕的無障礙名稱，以及被找到時它說的話。 */
    seek: {
      label: '躲起來的幽靈',
      found: '被你找到了！下次我會躲好一點。',
    },
  },

  flow: {
    play: '捲到開發流程圖，從頭播一次。',
    still: '減少動態效果開著，流程圖直接顯示完成的樣子。',
    usage: 'flow 後面接 play',
    missing: '這一頁沒有流程圖。',
  },

  /** `tour`：帶訪客依序送出五個指令。每一步寫短一點，320px 寬停靠時連同預填的指令要看得到。 */
  tour: {
    step: (at: number, total: number, text: string) => `${at}/${total} ${text}按 Enter 執行，q 離開。`,
    /** 依序對應 terminal.ts 的 tourCommands()。 */
    steps: ['看看有哪些專案。', '打開第一個專案。', '重播開發流程圖。', '把天空切到夜晚。', '放一顆流星。'],
    done: '走完了，指令都是你自己下的。help 還有更多，彩蛋進度看 achievements。',
    ended: '導覽結束，想再走一次就打 tour。',
    touch: '導覽要一邊看頁面一邊打指令，觸控裝置的螢幕放不下。打 help 挑一個試試吧。',
  },

  neofetch: {
    art: ['   .-----.', '  /       \\', ' |  o   o  |', ' |         |', ' |         |', ' |/\\/\\/\\/\\/|'],
    title: `${user}@${host}`,
    /** 都是 README 與 package.json 查得到的事實，不寫版本號與數量。 */
    rows: [
      ['OS', 'GitHub Pages'],
      ['Host', new URL(site.url).host],
      ['Framework', 'Astro（靜態輸出）'],
      ['UI', 'React（只在建置時渲染）'],
      ['CSS', 'Tailwind CSS'],
      ['Language', 'TypeScript'],
      ['Sky', 'Astronomy Engine'],
      ['Font', '系統字型＋俐方體 11 號'],
      ['Shell', '你正在用的這個'],
      ['Theme', '深色'],
    ],
  },

  /** 標題與專案卡片共用 labels.ts（「使用技術」「建立於」「連結」）。 */
  catProject: {
    stack: `${projectLabels.stack}${phrasing.colon}`,
    credits: `${projectLabels.credits}${phrasing.colon}`,
    links: `${projectLabels.links}${phrasing.colon}`,
  },

  /** `cat` 專案時組字用的標點，與頁面共用 labels.ts 的 phrasing：技術清單的分隔，以及出處說明前的冒號。 */
  listSeparator: phrasing.listSeparator,
  colon: phrasing.colon,

  install: {
    copied: (command: string) => `已複製「${command}」，貼到你自己的終端機試試。`,
    manual: '剪貼簿不能用，請手動複製這一行：',
    cannot: '這裡是瀏覽器裡的終端機，裝不了東西。想試的話，專案卡片的「自己裝來試試」有真的指令。',
  },

  test: {
    heading: '檢查目前這一頁：',
    pass: 'PASS',
    fail: 'FAIL',
    items: {
      anchors: '頁內錨點都有對應的 id',
      images: '圖片都有替代文字',
      h1: '全頁只有一個 h1',
      rel: '對外連結都有 rel="noreferrer"',
      ids: 'id 沒有重複',
      headings: '標題階層沒有跳級',
    },
    allPass: '全部通過。這不是 AI 自己回報的，是剛剛真的檢查過的。',
    someFail: '有項目沒過，上面列了前幾個。',
  },

  ghostsay: {
    usage: 'ghostsay 後面接要說的話，例如 ghostsay 你好',
    said: (text: string) => `幽靈說：「${text}」`,
    tooLong: (max: number) => `（太長了，幽靈只記得前 ${max} 個字）`,
  },

  /** 不列在 help、Tab 也不補完的指令。 */
  hidden: {
    vim: '要離開 vim 嗎？在這裡打 :q 沒用，但按 Esc 真的會關掉終端機。',
    emacs: 'emacs 太大，這台終端機裝不下。',
    nano: 'nano 是好選擇，可惜這裡沒有檔案可以改。',
    code: '編輯器開在我的電腦上，不在你的瀏覽器裡。',
    env: ['# 真正的金鑰不會放在公開的網站上。', 'GHOST=friendly', 'SECRETS=none'],
    claude: 'Claude Code 和 Codex 寫了這個網站大部分的程式，可是這裡叫不到它們。規格和驗收還是我來。',
    codex: 'Codex 也有份，頁尾有寫。今天不在這台終端機上。',
    found: (name: string) => `（找到彩蛋：${name}。打 achievements 看進度）`,
  },

  achievements: {
    heading: (found: number, total: number) => `已找到 ${found} / ${total} 個彩蛋`,
    names: {
      editor: '離不開的編輯器',
      dotfiles: '隱藏檔現身',
      env: '偷看 .env',
      claude: '呼叫 Claude',
      codex: '呼叫 Codex',
      seeker: '幽靈捉迷藏',
    },
    unknown: '???',
    memoryOnly: '（這個瀏覽器不能儲存，進度只到關掉這一頁為止）',
  },

  /**
   * 訪客第一次做到這些事時，往瀏覽器的 console 多印一行，接在下方 `consoleHint` 那一段之後。
   * 每一行都在事情發生的當下才印，每次載入頁面最多一次。
   */
  consoleLog: {
    status: { pass: 'PASS', warn: 'WARN', fail: 'FAIL' },
    lines: {
      opened: '開了終端機',
      command: '下了第一個指令',
      tour: '走完導覽',
      ghost: '找到幽靈',
      eggs: '彩蛋全部找到',
      sudo: '有人想 sudo',
      rm: 'rm 沒有成功（這是好事）',
    },
  },
} as const

/**
 * 頁面載入時印在瀏覽器 console 的一段（src/sections/terminal/consoleHint.ts 於建置時組字）。
 * 每一行在印出的當下都成立：看得到它的人開了 DevTools，而終端機還沒開過。
 */
export const consoleHint = {
  command: '$ test visitor',
  pass: terminal.test.pass,
  passed: ['打開了 DevTools', '會看 console'],
  skip: 'SKIP',
  skipped: '還沒開終端機（按 / 開啟）',
} as const
