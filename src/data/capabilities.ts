import type { ProjectSlug } from './projects'
import type { Capability } from './types'

/**
 * 作者實際負責的工作類型，以專案佐證。
 * `evidence` 的 slug 由型別檢查，寫錯或專案被移除時建置會失敗。
 */
const capabilityData = [
  {
    id: 'agent-tooling',
    title: '設計 agent 用的介面',
    description: '設計 agent 呼叫的介面：輸入格式、結構化錯誤與建議動作、MCP 工具與資源。',
    evidence: ['annealbridge', 'claude-cache-bar'],
  },
  {
    id: 'verification-gates',
    title: '讓結果自己對答案',
    description: '讓結果回頭對照原始需求：解的重新驗證、交付檔回讀量測、可印性檢查。',
    evidence: ['annealbridge', 'ai-cad-workshop'],
  },
  {
    id: 'cost-measurement',
    title: '把成本算給人看',
    description: '把 Prompt Cache 的命中、寫入與失效換算成看得懂的成本，並評估續期是否划算。',
    evidence: ['claude-cache-bar'],
  },
  {
    id: 'spec-driven-development',
    title: '先寫規格，再讓 AI 動手',
    description: '以規格、驗收條件、架構決策紀錄與 agent 規則文件，約束 AI agent 的實作。',
    evidence: ['ai-cad-workshop', 'bettabyte'],
  },
  {
    id: 'release',
    title: '發佈，然後繼續顧',
    description: '套件發佈、版本相容性、跨平台持續整合與使用文件。',
    evidence: ['annealbridge', 'ai-cad-workshop', 'bettabyte'],
  },
] as const satisfies readonly Capability<ProjectSlug>[]

export const capabilities: readonly Capability<ProjectSlug>[] = capabilityData

/** 能力項目的 id；其他語言的標題與說明以它對應。 */
export type CapabilityId = (typeof capabilityData)[number]['id']
