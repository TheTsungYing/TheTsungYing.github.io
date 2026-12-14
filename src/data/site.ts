import type { Pillar, Site } from './types'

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
      '先把需求寫成規格與驗收條件，再交給 AI agent 實作。',
      '為每個專案設計獨立於生成過程的驗證關卡，不以生成結果自己回報的數字為準。',
      '架構規則寫成測試與文件，讓 AI agent 與人都依同一套約束工作。',
      '提交、發佈與版本決定由我執行。',
    ],
    workflow: [
      {
        id: 'evaluate',
        title: '評估與試作',
        detail: '先釐清問題，不確定的部分用小規模試作驗證。',
        actor: 'human',
      },
      {
        id: 'spec',
        title: '拆批與規格',
        detail: '把工作切成小批，每批寫明範圍、驗收條件與必須停下來詢問的情況。',
        actor: 'human',
      },
      {
        id: 'implement',
        title: 'AI agent 實作',
        detail: '每批在獨立的工作階段與分支上實作並自我測試，完成後停在等待核准。',
        actor: 'agent',
      },
      {
        id: 'read-diff',
        title: '閱讀差異',
        detail: '我逐段閱讀程式差異。agent 的回報只當作說法，並明確區分已驗證與未驗證的項目。',
        actor: 'human',
      },
      {
        id: 'cross-review',
        title: '多模型交叉審查',
        detail: '由不同模型各自審查，逐條裁決要修或不修，不修的附上理由。',
        actor: 'agent',
      },
      {
        id: 'approve',
        title: '人工核准',
        detail: '提交、合併與版本標記由我執行，AI agent 不自行提交。',
        actor: 'human',
      },
      {
        id: 'acceptance',
        title: '手動驗收',
        detail: '自動測試驗不到的項目列成清單，逐項實測後才發佈。',
        actor: 'human',
      },
    ],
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
