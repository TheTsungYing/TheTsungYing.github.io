import type { Localized } from '../content'
import type * as zh from '../humans'

export const sourceComment = {
  lead: 'Reading the source? The full thing is here:',
} as const satisfies Localized<typeof zh.sourceComment>

export const humansTxt = {
  lead: 'llms.txt is for AI to read. This one is for humans.',
  team: {
    title: 'Who did what',
    owner: 'designs, writes specs, sets acceptance criteria, reviews, and releases',
    agents: { name: 'Claude Code, Codex', work: 'wrote most of the code for this site' },
  },
  tech: { title: 'Tech used in this project' },
  links: { title: 'Where to find things' },
} as const satisfies Localized<typeof zh.humansTxt>
