import type { Project } from './types'

/**
 * 專案資料。
 *
 * 新增專案：在陣列加入一筆物件即可，`slug` 不可重複。
 * 內容只寫公開 repo 或套件頁面查得到的事實，不寫會過期的版本號與統計數字。
 */
const projectData = [
  {
    slug: 'annealbridge',
    name: 'AnnealBridge',
    tagline: 'AI 出題，它求解，再把每個答案拿回原題檢查',
    summary:
      'AI agent 以結構化 JSON 描述要最佳化的問題，AnnealBridge 負責編譯、求解，並把每個解拿回原始問題重新驗證後排名。提供 MCP、命令列與 Python 三種介面。',
    tier: 'featured',
    order: 1,
    pillars: ['tooling', 'verification'],
    stack: ['Python', 'MCP', 'Pydantic', 'dimod', 'GitHub Actions'],
    stage: '已發佈至 PyPI 與 MCP Registry',
    facts: [
      '處理流程固定為：驗證、編譯（BQM 或 CQM）、求解、對原始問題重新驗證、排名。',
      '同一套協定後面有八個求解後端：四個在本機執行，四個連到 D-Wave 與 Fujitsu 的雲端服務。',
      'MCP server 提供求解、驗證、能力查詢與後端建議四個工具，並附帶範例文件與問題格式的 schema 作為資源。',
      '測試不需要 AI、網路或廠商帳號即可執行。',
    ],
    decisions: [
      {
        id: 'revalidate-solutions',
        title: '每個解都對原始問題重新驗證',
        detail: '候選解一律拿回原始 JSON 檢查限制條件，不以求解器回報的能量值為準。',
        source: 'https://github.com/TheTsungYing/AnnealBridge#how-it-works',
      },
      {
        id: 'structured-failures',
        title: '失敗以結構化結果回傳',
        detail: '每種結果都有狀態，失敗另附錯誤碼與建議動作，讓 agent 能修正後重送。無可行解視為答案，不視為失敗。',
        source: 'https://github.com/TheTsungYing/AnnealBridge#design-guarantees',
      },
      {
        id: 'no-silent-decisions',
        title: '不替使用者做靜默決定',
        detail: '後端不可用時回報而不替換，參數超過上限時拒絕而不截斷，未宣告的欄位拒絕而不忽略。',
        source: 'https://github.com/TheTsungYing/AnnealBridge#design-guarantees',
      },
    ],
    caveats: [
      '只有窮舉的 exact 後端能證明最佳解，且有變數數量上限；其餘本機後端是啟發式演算法，最好的解不一定是最佳解。',
      '不支援連續變數、非線性目標與非線性限制。',
      '雲端後端需要廠商憑證並明確啟用，預設關閉。',
    ],
    links: [
      { kind: 'repo', label: 'GitHub', href: 'https://github.com/TheTsungYing/AnnealBridge' },
      { kind: 'package', label: 'PyPI', href: 'https://pypi.org/project/annealbridge/' },
      {
        kind: 'docs',
        label: '文件',
        href: 'https://github.com/TheTsungYing/AnnealBridge/blob/main/docs/README.md',
      },
    ],
    license: 'MIT',
    install: {
      label: '從 PyPI 安裝',
      command: 'pip install annealbridge',
      source: 'https://github.com/TheTsungYing/AnnealBridge#quick-start',
    },
    thumbnail: {
      src: '/images/projects/thumb-annealbridge.webp',
      alt: '四座城市的最佳路線示意，A、B、C、D 依序連線',
      width: 640,
      height: 400,
    },
  },
  {
    slug: 'ai-cad-workshop',
    name: 'AI CAD Workshop',
    tagline: '用中文說出想做的零件，拿到量測過的 STEP 檔',
    summary:
      '給 Claude Code 與 Codex 使用的繁體中文 3D 列印工作室範本。AI 先訪談需求再建模，交付前從匯出的 STEP 檔讀回尺寸，並做 FDM 可印性檢查。',
    tier: 'featured',
    order: 2,
    pillars: ['cross-domain', 'verification'],
    stack: ['Python', 'build123d', 'STEP', 'Claude Code', 'Codex', 'GitHub Actions'],
    stage: '範本可用，早期版本',
    facts: [
      '流程為：需求訪談、參數化建模、STEP 回讀量測、FDM 可印性檢查、版本化交付。',
      '有安裝 Bambu Studio 時，交付前會在背景切片，讀回是否需要支撐、用料與預估時間。',
      '修改下載的模型時記錄來源、作者與授權，並比對修改前後的量測結果與形狀。',
      'Windows 11 已實際使用；macOS 與 Linux 通過自動化測試，尚未實機操作。',
    ],
    decisions: [
      {
        id: 'measure-delivered-step',
        title: '尺寸從交付檔讀回',
        detail: '外尺寸、配合尺寸與實體數量從匯出的 STEP 檔讀回比對，不以程式裡的數值為準。',
        source: 'https://github.com/TheTsungYing/ai-cad-workshop#它會幫你把關什麼',
      },
      {
        id: 'acceptance-before-modeling',
        title: '先確認驗收條件再建模',
        detail: '功能件先訪談用途與限制，整理成含驗收條件的需求文件，使用者確認後才開始建模。',
        source: 'https://github.com/TheTsungYing/ai-cad-workshop#它會幫你把關什麼',
      },
      {
        id: 'versioned-deliveries',
        title: '每次交付都是一個保留的版本',
        detail: '每版一個資料夾，附重建用的原始程式快照。不能用的版本標示作廢，不刪除。',
        source: 'https://github.com/TheTsungYing/ai-cad-workshop#它會幫你把關什麼',
      },
    ],
    caveats: [
      '建模本身由 text-to-cad 負責，本專案是架在它上面的工作流程與檢查工具。',
      '強度估算僅為初步估算，是否足夠仍以試印為準。',
    ],
    credits: [
      {
        label: 'text-to-cad',
        href: 'https://github.com/earthtojake/text-to-cad',
        note: '建模與預覽',
      },
      {
        label: 'mattpocock/skills',
        href: 'https://github.com/mattpocock/skills',
        note: '需求訪談技能',
      },
    ],
    links: [
      { kind: 'repo', label: 'GitHub', href: 'https://github.com/TheTsungYing/ai-cad-workshop' },
      {
        kind: 'example',
        label: '完整範例',
        href: 'https://github.com/TheTsungYing/ai-cad-workshop/tree/main/examples/desk-cable-clip',
      },
    ],
    license: 'MIT',
    install: {
      label: '用 Git 下載工作室',
      command: 'git clone https://github.com/TheTsungYing/ai-cad-workshop.git',
      source: 'https://github.com/TheTsungYing/ai-cad-workshop#開始使用',
    },
    thumbnail: {
      src: '/images/projects/thumb-ai-cad-workshop.webp',
      alt: '桌邊集線座的立體模型與外尺寸標示',
      width: 640,
      height: 400,
    },
  },
  {
    slug: 'claude-cache-bar',
    name: 'claude-cache-bar',
    tagline: '看得見 Claude Code 的 Prompt Cache 正在做什麼',
    summary:
      'Claude Code 外掛，顯示快取還有多久到期、每次請求從快取讀了多少、快取何時失效與可能原因，並可在到期前續期。',
    tier: 'featured',
    order: 3,
    pillars: ['tooling', 'verification'],
    stack: ['TypeScript', 'Claude Code Plugin', 'SVG'],
    stage: '可從 plugin marketplace 安裝',
    facts: [
      '桌面版在輸入框上方顯示倒數與命中率，側邊面板顯示每次請求的成本圖與快取失效清單；終端機與 VS Code 顯示一行狀態列。',
      '成本以未快取 token 的等值呈現：讀取與寫入依官方價格倍率換算。',
      '快取失效依 context 大小與前後兩次請求的命中率判定，靈敏度可調。',
      '介面提供英文與繁體中文。',
    ],
    decisions: [
      {
        id: 'inferred-ttl',
        title: 'TTL 以推論取得，並偏向提早警告',
        detail:
          'Claude Code 不提供快取存活時間，因此依閒置時間與命中率推論。未確認前一律假設較短的存活時間。',
        source: 'https://github.com/TheTsungYing/claude-cache-bar#how-the-ttl-is-detected',
      },
      {
        id: 'bounded-keepalive',
        title: '自動續期有明確上限',
        detail: '自動續期受次數與最小 context 大小限制，並可另設閒置時間上限，避免無人使用時持續消耗 token。',
        source: 'https://github.com/TheTsungYing/claude-cache-bar#keeping-the-cache-warm',
      },
    ],
    caveats: [
      '倒數是推估值，不是讀取值。',
      '只計算主對話，不含 subagent。',
      '依賴 Claude Code 的 early-access 外掛 API，需要較新的 Claude Code 版本。',
      '續期本身會消耗 token。',
    ],
    links: [
      { kind: 'repo', label: 'GitHub', href: 'https://github.com/TheTsungYing/claude-cache-bar' },
    ],
    license: 'MIT',
    thumbnail: {
      src: '/images/projects/thumb-claude-cache-bar.webp',
      alt: '快取剩餘時間的倒數錶盤',
      width: 640,
      height: 400,
    },
  },
  {
    slug: 'bettabyte',
    name: 'BettaByte',
    tagline: '住在桌布裡、有自主行為的鬥魚',
    summary:
      'Windows 動態桌布：Three.js 繪製的 3D 水族箱裡有一隻鬥魚。牠有感官、需求與情緒，並會隨著使用者的對待方式慢慢改變。行為來自可解釋的機制，不靠繁重的機器學習。',
    tier: 'featured',
    order: 4,
    pillars: ['cross-domain'],
    stack: ['TypeScript', 'Three.js', 'GLSL', 'Vite', 'Vitest', 'Biome'],
    stage: '路線圖各階段已完成',
    facts: [
      '行為由效用評分、需求與情緒、轉向行為組成；學習指的是信任、習慣化、時段與地點記憶。',
      '感官包含有後方盲區的視野與側線，游標在身後快速移動時會受驚。',
      '在 Lively Wallpaper 中以網頁桌布執行，全螢幕程式執行時自動暫停。',
    ],
    decisions: [
      {
        id: 'simulation-rendering-split',
        title: '模擬與渲染分層',
        detail: '模擬層是不依賴 Three.js 與 DOM 的純 TypeScript，渲染層只讀取模擬狀態。',
        source: 'https://github.com/TheTsungYing/bettabyte#project-structure',
      },
      {
        id: 'explainable-behavior',
        title: '以可解釋機制取代繁重的機器學習',
        detail: '真實感來自動畫、自然的運動與鬥魚的習性，每個行為都能追溯到具體的評分與狀態。',
        source: 'https://github.com/TheTsungYing/bettabyte/blob/main/docs/vision.md',
      },
    ],
    caveats: ['僅支援 Windows，需要 Lively Wallpaper。'],
    links: [
      { kind: 'repo', label: 'GitHub', href: 'https://github.com/TheTsungYing/bettabyte' },
      {
        kind: 'docs',
        label: '架構決策紀錄',
        href: 'https://github.com/TheTsungYing/bettabyte/tree/main/docs/adr',
      },
    ],
    license: 'MIT',
    thumbnail: {
      src: '/images/projects/thumb-bettabyte.webp',
      alt: '藍色鬥魚游過沉木與水草',
      width: 640,
      height: 400,
    },
  },
  {
    slug: 'fastapi-notebook',
    name: 'fastapi-notebook',
    tagline: 'FastAPI 筆記後端',
    summary: '早期練習：以 FastAPI 與 MySQL 實作使用者驗證與筆記的新增、查詢、更新、刪除與搜尋。',
    tier: 'secondary',
    order: 1,
    pillars: [],
    stack: ['Python', 'FastAPI', 'MySQL'],
    stage: '早期練習',
    facts: [],
    decisions: [],
    caveats: [],
    links: [
      { kind: 'repo', label: 'GitHub', href: 'https://github.com/TheTsungYing/fastapi-notebook' },
    ],
  },
] as const satisfies readonly Project[]

/** 單一專案資料的字面型別，用來取得各專案的決定 `id`（見 content.ts 的 `DecisionIds`）。 */
export type ProjectData = (typeof projectData)[number]

export type ProjectSlug = ProjectData['slug']

function byOrder(a: Project, b: Project): number {
  return a.order - b.order
}

export const projects: readonly Project[] = projectData

export const featuredProjects: readonly Project[] = projects
  .filter((project) => project.tier === 'featured')
  .toSorted(byOrder)

export const secondaryProjects: readonly Project[] = projects
  .filter((project) => project.tier === 'secondary')
  .toSorted(byOrder)

/** 專案在頁面上的錨點 id（規則在 src/lib/anchors.ts，元件直接從那裡匯入）。 */
export { projectAnchorId } from '../lib/anchors'

export function findProject(slug: ProjectSlug): Project {
  const project = projects.find((candidate) => candidate.slug === slug)
  if (project === undefined) {
    throw new Error(`找不到專案：${slug}`)
  }
  return project
}
