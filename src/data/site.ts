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

type WorkflowStepId = (typeof workflowSteps)[number]['id']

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

export const site: Site = {
  url: 'https://thetsungying.github.io/',
  lang: 'zh-Hant-TW',
  locale: 'zh_TW',
  name: 'TsungYing',
  handle: 'TheTsungYing',
  role: 'AI Agent / LLM 應用工程師',
  tagline: '把 AI 能力做成可驗證、可交付的工具',
  description:
    'TsungYing 的個人作品集：給 AI agent 使用的最佳化中介層、繁體中文 AI CAD 工作流、Claude Code Prompt Cache 監控外掛。專案以 Python 為主、TypeScript 為輔。',
  intro: [
    '我做的是讓 AI agent 可以放心使用的工具：輸入有明確的格式，輸出會回頭對照原始需求驗證，失敗時說清楚原因。',
    '這裡收錄的都是個人專案，以 Python 為主、TypeScript 為輔。',
  ],
  approach: {
    title: '開發方式',
    statement:
      '這些專案的程式碼多數由 Claude Code 與 Codex 依我的規格產出。我負責的是問題定義、架構決策、規格、驗收條件、審查與發佈。',
    responsibilities: [
      '規格與驗收條件由我定案後，才交給 AI agent 實作。',
      '為每個專案設計獨立於生成過程的驗證關卡，不以生成結果自己回報的數字為準。',
      '架構規則寫成測試與文件，讓 AI agent 與人都依同一套約束工作。',
      '未經我核准不提交；合併、發佈與版本決定由我執行。',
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
}

export const pillars: readonly Pillar[] = [
  {
    id: 'tooling',
    title: 'AI 工具產品化',
    description: '把能力包裝成 AI agent 可以直接呼叫的工具：MCP server、Claude Code 外掛、命令列。',
  },
  {
    id: 'cross-domain',
    title: '跨領域整合',
    description: '把 AI agent 接上參數化 CAD 與 3D 列印這類有實體結果的流程。',
  },
  {
    id: 'verification',
    title: '成本與正確性',
    description: '量測實際的快取用量，並把每個結果拿回原始需求重新驗證。',
  },
]
