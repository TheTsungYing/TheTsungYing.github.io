import type { CapabilityTexts } from '../content'

/** 英文頁的「我負責的工作」，以能力的 id 對應 src/data/capabilities.ts；佐證專案共用中文那一份。 */
export const capabilityTexts = {
  'agent-tooling': {
    title: 'Interfaces designed for agents',
    description:
      'Design the interfaces agents call: input formats, structured errors with suggested actions, and MCP tools and resources.',
  },
  'verification-gates': {
    title: 'Answers checked against the question',
    description:
      'Check results against the original requirements: re-validating solutions, reading back and measuring delivered files, and checking printability.',
  },
  'cost-measurement': {
    title: 'Doing the cost math for humans',
    description:
      'Turn prompt cache hits, writes, breaks, and expirations into costs people can understand, and work out whether extending the cache pays off.',
  },
  'spec-driven-development': {
    title: 'Specs first, then the AI',
    description:
      'Use specs, acceptance criteria, architecture decision records, and agent rule files to constrain what AI agents implement.',
  },
  release: {
    title: 'Release it, then keep looking after it',
    description: 'Publishing packages, version compatibility, cross-platform CI, and user documentation.',
  },
} as const satisfies CapabilityTexts
