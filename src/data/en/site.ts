import type { PillarTexts, SiteText } from '../content'

/**
 * 英文頁的網站文字，譯自 src/data/site.ts 的中文定稿。
 * 標語只用 ASCII 字元（像素字），並以「, 」分成兩個子句換行。
 */
export const siteText = {
  notFound: {
    title: "There's nothing here but me",
    description: "The page you're looking for doesn't exist. It may have been removed, or there may be a typo in the address.",
    home: 'Back to the home page',
  },
  ogImageSrc: '/images/og-image-en.jpg',
  role: 'AI agent / LLM application engineer',
  tagline: 'AI writes code, I check its work',
  highlight: 'Tools for AI agents, published on PyPI and the MCP Registry',
  description:
    "TsungYing's portfolio: optimization middleware for AI agents, an AI CAD workflow in Traditional Chinese, and a prompt cache monitor plugin for Claude Code. The projects are mostly Python, with some TypeScript.",
  intro: [
    "Most of my tools work the same way: the AI hands in an answer, and the tool checks it against the original problem. If it's wrong, the tool points out where it went wrong.",
    'Everything here is a personal project, mostly Python with some TypeScript. AI agents wrote most of the code; the specs and acceptance criteria are mine.',
  ],
  greeting: "Hi, there's a fish to feed further down.",
  footerNote: ['Co-authored-by: Claude Code, Codex', 'Reviewed-by: TsungYing'],
  approach: {
    title: 'How I work',
    statement:
      'To be upfront: most of the code in these projects was written by Claude Code and Codex from my specs. My part is designing what to build, writing the specs, setting the acceptance criteria, reviewing, and hitting release.',
    responsibilities: [
      "AI agents don't start until I've signed off on the spec and acceptance criteria.",
      "Every project has a verification gate the AI doesn't control. The AI's self-reported numbers don't count.",
      'Architecture rules are written down as tests and docs, so the AI agents and I follow the same rulebook.',
      'Nothing gets committed without my OK. Merges, releases, and versions are my call.',
    ],
    workflow: {
      direction: {
        title: 'Set the direction',
        detail: 'Start by stating the problem to solve and the rough direction.',
      },
      interview: {
        title: 'Talk through requirements',
        detail:
          'When the scope is large or the direction is unclear, the AI agent asks me one question at a time, and I make the call on each one.',
      },
      'draft-spec': {
        title: 'Draft the spec, split into batches',
        detail:
          'Split the work into small batches, each with its scope, acceptance criteria, and stop conditions. A single session that runs start to finish tends to lose focus, introduce conflicting logic, and miss details.',
      },
      'confirm-spec': {
        title: 'Finalize the spec',
        detail:
          "Anything that doesn't match what I expected gets revised until it does. Implementation starts only after the spec is final, and I decide whether the batches run in order or in parallel.",
      },
      implement: {
        title: 'Implement',
        detail:
          'Each batch is implemented and self-tested in its own session. If a premise of the spec turns out to be false, the agent stops and reports back instead of switching approaches on its own.',
      },
      verify: {
        title: 'Cross-check',
        detail:
          'The main session reads the diff, checks the test logs, and lists verified and unverified items separately.',
      },
      review: {
        title: 'Review',
        detail:
          'For core features or high-impact changes, two different models review in parallel, and each finding gets a ruling. Everything else gets a lighter review.',
      },
      approve: {
        title: 'Approve the commit',
        detail:
          'I decide after reading the cross-check and review results and spot-checking the diff. Nothing is committed without my approval.',
      },
      release: {
        title: 'Test and release',
        detail:
          "The AI agent lists what automated tests can't cover, and I test each item myself. I handle merging, version tagging, and releases.",
      },
    },
    workflowLoops: {
      'revise-spec': {
        reason: 'If a premise of the spec turns out to be false during implementation, go back and revise the spec.',
      },
      rework: {
        reason: 'If review or testing finds a problem, go back to implementation and fix it.',
      },
    },
    workflowLabels: {
      human: 'Me',
      agent: 'AI agent',
      gate: 'Needs my approval',
      optional: 'If needed',
      batch: 'Each batch, in order',
      viewFullWorkflow: 'View the full workflow',
      replay: 'Replay',
    },
    workflowNote: 'Small changes take a shorter path: confirm the direction, then implement, cross-check, and commit.',
  },
} as const satisfies SiteText

/** 英文頁的「我在意的三件事」，以支柱的 id 對應 src/data/site.ts 的 `pillars`。 */
export const pillarTexts = {
  tooling: {
    title: 'Tools agents can call',
    description:
      'Package features as tools AI agents can call directly: MCP servers, Claude Code plugins, and command-line tools.',
  },
  'cross-domain': {
    title: 'Not just in the terminal',
    description:
      'Connect AI agents to parametric CAD and 3D printing. Also, I keep a betta fish that lives in a desktop wallpaper.',
  },
  verification: {
    title: "What it costs, whether it's right",
    description:
      'Measure how much of the cache actually gets used, then check every result against the original requirements.',
  },
} as const satisfies PillarTexts
