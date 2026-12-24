import type { Pillar, Site, WorkflowLoop, WorkflowStep } from './types'

/** 較大功能的開發流程。批次步驟（scope 為 batch）必須連續排列。 */
const workflowSteps = [
  {
    id: 'direction',
    title: '整體方向',
    detail: '先講清楚要解決的問題與大致方向。',
    actor: 'human',
    scope: 'trunk',
  },
  {
    id: 'interview',
    title: '需求訪談',
    detail: '範圍較大或方向不明時，讓 AI agent 逐題反問，我逐題決定。',
    actor: 'human',
    scope: 'trunk',
    optional: true,
  },
  {
    id: 'draft-spec',
    title: '起草規格與分批',
    detail:
      '把工作拆成小批，每批寫明範圍、驗收條件與必須停下的情況。拆批是因為同一個工作階段做到底，容易注意力分散、邏輯衝突、遺漏細節。',
    actor: 'agent',
    scope: 'trunk',
  },
  {
    id: 'confirm-spec',
    title: '規格定案',
    detail: '與我預期不符的地方來回修正，定案後才開始實作，並決定各批依序或平行進行。',
    actor: 'human',
    scope: 'trunk',
    gate: true,
  },
  {
    id: 'implement',
    title: '實作',
    detail:
      '每批在獨立的工作階段實作並自我測試。發現規格的前提不成立就停下回報，不自行更換做法。',
    actor: 'agent',
    scope: 'batch',
  },
  {
    id: 'verify',
    title: '複核',
    detail: '主工作階段閱讀差異、核對測試紀錄，分開列出已驗證與未驗證的項目。',
    actor: 'agent',
    scope: 'batch',
  },
  {
    id: 'review',
    title: '審查',
    detail:
      '動到核心功能或影響較大時，由兩個不同模型平行審查並逐條裁決；其餘做較輕量的審查。',
    actor: 'agent',
    scope: 'batch',
  },
  {
    id: 'approve',
    title: '核准提交',
    detail: '我看過複核與審查結果、抽讀差異後決定。未經我核准不提交。',
    actor: 'human',
    scope: 'batch',
    gate: true,
  },
  {
    id: 'release',
    title: '實測與發佈',
    detail:
      'AI agent 列出自動測試驗不到的項目，我逐項實測。合併、版本標記與發佈由我執行。',
    actor: 'human',
    scope: 'trunk',
    gate: true,
  },
] as const satisfies readonly WorkflowStep[]

/** 開發流程步驟的 id；其他語言的步驟文字以它對應。 */
export type WorkflowStepId = (typeof workflowSteps)[number]['id']

const workflowLoops = [
  {
    id: 'revise-spec',
    from: ['implement'],
    to: 'confirm-spec',
    reason: '實作中發現規格的前提不成立時，退回修訂規格。',
  },
  {
    id: 'rework',
    from: ['review', 'release'],
    to: 'implement',
    reason: '審查或實測發現問題時，退回實作修正。',
  },
] as const satisfies readonly WorkflowLoop<WorkflowStepId>[]

/** 流程退回情況的 id；其他語言的說明以它對應。 */
export type WorkflowLoopId = (typeof workflowLoops)[number]['id']

// 名字、職稱與標語另外寫成常數，分享預覽圖的替代文字直接由這三項組成，不另寫句子。
const name = 'TsungYing'
const role = 'AI Agent / LLM 應用工程師'
const tagline = 'AI 寫程式，我負責對答案'

export const site: Site = {
  url: 'https://thetsungying.github.io/',
  name,
  handle: 'TheTsungYing',
  role,
  tagline,
  highlight: '做給 AI agent 用的工具，已發佈到 PyPI 與 MCP Registry',
  description:
    'TsungYing 的個人作品集：給 AI agent 使用的最佳化中介層、繁體中文 AI CAD 工作流、Claude Code Prompt Cache 監控外掛。專案以 Python 為主、TypeScript 為輔。',
  intro: [
    '我做的工具大多長這樣：AI 交出答案，工具再拿回原題檢查一次；錯了會講清楚錯在哪。',
    '這裡都是個人專案，Python 為主、TypeScript 為輔。程式碼多數是 AI agent 寫的，規格和驗收是我的。',
  ],
  greeting: '嗨，往下有魚可以餵。',
  footerNote: ['Co-authored-by: Claude Code, Codex', 'Reviewed-by: TsungYing'],
  sectionPaths: {
    projects: '~/projects',
    approach: '~/workflow',
    capabilities: '~/role',
    more: '~/archive',
  },
  notFound: {
    terminal: ['$ cd /this/page', 'cd: no such file or directory'],
    console: { command: '$ test page', fail: 'FAIL', failed: '找到這個頁面' },
    title: '這裡什麼都沒有，只有我',
    description: '你要找的網址不存在，可能已經移除，或是打錯了。',
    home: '回到首頁',
  },
  approach: {
    title: '開發方式',
    statement:
      '先說清楚：這些專案的程式碼多數是 Claude Code 與 Codex 照我的規格寫的。我負責想清楚要做什麼、定規格與驗收條件、審查，還有按下發佈。',
    responsibilities: [
      '規格與驗收條件我定案了，AI agent 才動手。',
      '每個專案都有一道不歸 AI 管的驗證關卡；AI 自己回報的數字不算數。',
      '架構規則寫成測試與文件，AI agent 和我都照同一套來。',
      '我沒點頭就不提交；合併、發佈與版本由我決定。',
    ],
    workflow: workflowSteps,
    workflowLoops,
    workflowLabels: {
      human: '我',
      agent: 'AI agent',
      gate: '等我核准',
      optional: '視情況',
      batch: '每一批依序經過',
      viewFullWorkflow: '查看完整流程',
      replay: '重播',
    },
    workflowNote: '小改動走精簡流程：確認方向後直接實作、複核、提交。',
  },
  profiles: [{ label: 'GitHub', href: 'https://github.com/TheTsungYing' }],
  email: '90807ian@gmail.com',
  // 由 scripts/build-og-image.mjs 從建置後的首頁產生；圖上的三行文字就是 name、role 與 tagline。
  ogImage: {
    src: '/images/og-image.jpg',
    width: 1200,
    height: 630,
    alt: `${name} · ${role} · ${tagline}`,
  },
}

export const pillars: readonly Pillar[] = [
  {
    id: 'tooling',
    title: '讓 agent 叫得動',
    description: '把功能包成 AI agent 可以直接呼叫的工具：MCP server、Claude Code 外掛、命令列。',
  },
  {
    id: 'cross-domain',
    title: '不只待在終端機裡',
    description: '把 AI agent 接上參數化 CAD 與 3D 列印，也養了一隻住在桌布裡的鬥魚。',
  },
  {
    id: 'verification',
    title: '錢花在哪、答案對不對',
    description: '實際量快取用了多少，再把每個結果拿回原始需求驗一次。',
  },
]

/** 寄信用的 `mailto:` 網址，頁尾與 `/llms.txt` 共用。 */
export const emailHref = `mailto:${site.email}`
