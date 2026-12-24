import type { ProjectTexts } from '../content'

/**
 * English text for every project in projects.ts, keyed by slug and decision id.
 * Links, credits, tech, licenses and commands are shared with projects.ts.
 */
export const projectTexts = {
  annealbridge: {
    tagline: 'An AI agent poses the problem; it solves it and checks every answer against the original',
    summary:
      'An AI agent describes what to optimize as structured JSON; AnnealBridge compiles and solves it, checks every solution against the original problem, and ranks the results. It can be used through MCP, a CLI, or plain Python.',
    stage: 'Published on PyPI and the MCP Registry',
    facts: [
      'The pipeline is fixed: validate, compile (BQM or CQM), solve, re-validate against the original problem, rank.',
      'Eight backends sit behind one protocol: four run locally, and four connect to D-Wave and Fujitsu cloud services.',
      'The MCP server offers four tools (solving, validation, capability lookup, and backend recommendation) and serves example documents and the problem schema as resources.',
      'The tests run without an AI, a network, or a vendor account.',
    ],
    decisions: {
      'revalidate-solutions': {
        title: 'Every solution is re-validated against the original problem',
        detail:
          'Every candidate is checked against the constraints in the original JSON rather than trusting the energy the solver reports.',
      },
      'structured-failures': {
        title: 'Failures come back as structured results',
        detail:
          'Every outcome carries a status, and every failure carries an error code with a recommended action, so the agent can fix the problem and send it again. An infeasible problem is an answer, not a failure.',
      },
      'no-silent-decisions': {
        title: 'No silent decisions',
        detail:
          'An unavailable backend is reported, never swapped. An over-limit parameter is rejected, never clamped. An undeclared field is rejected, never ignored.',
      },
    },
    caveats: [
      'Only the exhaustive exact backend can prove an optimum, and it has a limit on the number of variables; the other local backends are heuristics whose best answer may not be the optimum.',
      'Continuous variables, non-linear objectives, and non-linear constraints are not supported.',
      'Cloud backends need a vendor credential and must be enabled explicitly; they are off by default.',
    ],
    links: {
      'https://github.com/TheTsungYing/AnnealBridge/blob/main/docs/README.md': 'Docs',
    },
    installLabel: 'Install from PyPI',
    thumbnailAlt: 'Sketch of the best route through four cities, connecting A, B, C, and D in order',
  },
  'ai-cad-workshop': {
    tagline: 'Describe a part in Chinese, get a measured STEP file',
    summary:
      'A Traditional Chinese 3D-printing workshop template for Claude Code and Codex. The AI interviews you about your requirements before modeling, and before delivery it reads the dimensions back from the exported STEP file and runs an FDM printability check.',
    stage: 'Usable template, early version',
    facts: [
      'The workflow: requirements interview, parametric modeling, STEP read-back measurement, FDM printability check, versioned delivery.',
      'When Bambu Studio is installed, the part is sliced in the background before delivery, and the result is read back: whether it needs supports, how much filament it uses, and the estimated time.',
      'When a downloaded model is changed, its source, author, and license are recorded, and the measurements and shape before and after the change are compared.',
      'Windows 11 has been used hands-on; macOS and Linux pass the automated tests but have not been used hands-on yet.',
    ],
    decisions: {
      'measure-delivered-step': {
        title: 'Dimensions are read back from the delivered file',
        detail:
          'Outer dimensions, fit dimensions, and the number of solids are read back from the exported STEP file and compared, rather than trusting the numbers in the code.',
        source: 'https://github.com/TheTsungYing/ai-cad-workshop/blob/main/README.en.md#how-it-differs-from-text-to-cad-alone',
      },
      'acceptance-before-modeling': {
        title: 'Acceptance criteria come before modeling',
        detail:
          'For a functional part, an interview first settles its purpose and limits, and the result becomes a requirements document with acceptance criteria. Modeling starts only after you confirm it.',
        source: 'https://github.com/TheTsungYing/ai-cad-workshop/blob/main/README.en.md#how-it-differs-from-text-to-cad-alone',
      },
      'versioned-deliveries': {
        title: 'Every delivery is kept as its own version',
        detail:
          'Each release gets its own folder with a source snapshot for rebuilding. A release that turns out to be unusable is marked as withdrawn instead of being deleted.',
        source: 'https://github.com/TheTsungYing/ai-cad-workshop/blob/main/README.en.md#how-it-differs-from-text-to-cad-alone',
      },
    },
    caveats: [
      'The modeling itself is done by text-to-cad; this project adds the workflow and checking tools on top of it.',
      'The strength estimate is only a first pass; whether a part is strong enough is still decided by a test print.',
    ],
    links: {
      'https://github.com/TheTsungYing/ai-cad-workshop/tree/main/examples/desk-cable-clip': 'Full example',
    },
    credits: {
      'https://github.com/earthtojake/text-to-cad': 'Modeling and preview',
      'https://github.com/mattpocock/skills': 'Requirements interview skill',
    },
    installLabel: 'Clone the workshop with Git',
    thumbnailAlt: '3D model of the desk cable clip, labeled with its outer dimensions',
  },
  'claude-cache-bar': {
    tagline: 'See what your Claude Code prompt cache is doing',
    summary:
      'A Claude Code plugin that shows how long until the cache expires, how much each request read from it, and when it broke, with the likely cause. It can also extend the cache before it expires.',
    stage: 'Installs as a Claude Code plugin',
    facts: [
      'On desktop, a band above the prompt shows the countdown and hit rate, and a side panel shows a per-request cost chart and the list of cache breaks; the terminal and VS Code get one status line.',
      'Cost is shown in uncached-token equivalents: reads and writes are converted with the official price multipliers.',
      'A cache break is judged by the context size and the hit rates of two consecutive requests, with adjustable sensitivity.',
      'The interface is available in English and Traditional Chinese.',
    ],
    decisions: {
      'inferred-ttl': {
        title: 'The TTL is inferred, erring toward an early warning',
        detail:
          "Claude Code doesn't tell plugins how long the cache lives, so it is inferred from idle time and hit rate. Until that is confirmed, the shorter lifetime is assumed.",
      },
      'bounded-keepalive': {
        title: 'Automatic extension has hard limits',
        detail:
          'Automatic extension is capped by a maximum number of extensions, a minimum context size, and an optional idle-time limit, so it does not keep spending tokens while nobody is using it.',
      },
    },
    caveats: [
      'The countdown is an estimate, not a reading.',
      'Only the main conversation is counted, not subagents.',
      'It relies on the early-access Claude Code plugin API and needs a recent version of Claude Code.',
      'Extending the cache costs tokens.',
    ],
    thumbnailAlt: 'Countdown dial showing the time left on the cache',
  },
  bettabyte: {
    tagline: 'An autonomous betta fish that lives in your wallpaper',
    summary:
      'An animated desktop wallpaper for Windows: a 3D aquarium rendered with Three.js, with one betta fish in it. The fish has senses, needs, and moods, and it slowly adapts to how you treat it. Its behavior comes from interpretable mechanisms, not heavy machine learning.',
    stage: 'All roadmap phases are done',
    facts: [
      'Behavior is built from utility scoring, needs and moods, and steering behaviors; "learning" means trust, habituation, and time-of-day and place memory.',
      "The fish's senses include a field of view with a rear blind spot and a lateral line; fast cursor movement behind the fish startles it.",
      'The wallpaper runs in Lively Wallpaper as a web wallpaper and pauses automatically while a fullscreen app is running.',
    ],
    decisions: {
      'simulation-rendering-split': {
        title: 'Simulation and rendering are separate layers',
        detail:
          'The simulation layer is pure TypeScript with no Three.js and no DOM; the rendering layer only reads simulation state.',
      },
      'explainable-behavior': {
        title: 'Interpretable mechanisms, not heavy machine learning',
        detail:
          'Realism comes from animation, natural motion, and betta habits, and every behavior can be traced back to specific scores and state.',
      },
    },
    caveats: ['Windows only; requires Lively Wallpaper.'],
    links: {
      'https://github.com/TheTsungYing/bettabyte/tree/main/docs/adr': 'Architecture decision records',
    },
    thumbnailAlt: 'A blue betta fish swimming past driftwood and plants',
  },
  'fastapi-notebook': {
    tagline: 'A FastAPI notes backend',
    summary:
      'Early practice project: a FastAPI and MySQL backend with user authentication and notes that can be created, viewed, updated, deleted, and searched.',
    stage: 'Early practice project',
    facts: [],
    decisions: {},
    caveats: [],
  },
} as const satisfies ProjectTexts
