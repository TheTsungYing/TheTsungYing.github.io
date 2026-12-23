/**
 * 英文頁的隱藏終端機，結構與 src/data/terminal.ts 相同，指令名稱兩種語言共用。
 * 瀏覽器端第一次開啟終端機時，依頁面的語言只載入其中一份。
 */
import type { Localized } from '../content'
import type { ProjectSlug } from '../projects'
import { site } from '../site'
import type * as zh from '../terminal'
import { collection } from './exhibits'
import { contactLabels, phrasing, projectLabels } from './labels'
import { siteText } from './site'

const user = 'visitor'
const host = 'tsungying'

const sections = Object.entries(site.sectionPaths).map(([id, path]) => ({
  id,
  name: path.replace(/^~\//, ''),
}))

export const terminal = {
  openLabel: 'Open the terminal',
  name: 'Terminal',
  closeLabel: 'Close the terminal',
  expandLabel: 'Expand the terminal',
  inputLabel: 'Type a command',
  title: `${user}@${host}: ~`,
  prompt: `${user}@${host}:~$`,
  sections,
  file: 'ghost.txt',
  servedFiles: [
    { name: 'llms.txt', path: '/en/llms.txt' },
    { name: 'humans.txt', path: '/en/humans.txt' },
  ],
  feedProject: 'bettabyte' satisfies ProjectSlug,

  welcome: ['You found it. Every command here actually works.', "First time here? Type tour and I'll show you around. help lists everything. Esc or exit to leave."],
  welcomeTouch: 'Type help to see what you can do. Esc or exit to leave.',

  help: {
    heading: 'Commands:',
    rows: [
      ['help', 'List the commands (this one)'],
      ['tour', 'Five commands you run yourself, with a guide'],
      ['ls', "See what's here"],
      ['cd <section>', 'Go to that section; cd ~ goes back to the top'],
      ['whoami', "Who you are, and who I am while we're at it"],
      ['contact', 'How to reach me'],
      ['cat ghost.txt', 'The ghost introduces itself'],
      ['ghost', 'Call the ghost'],
      ['feed', 'Go to the fish tank'],
      ['git log', 'Where the two lines in the footer come from'],
      ['man <command>', 'How to use that command'],
      ['history', "Commands you've typed"],
      ['date', 'The current date and time'],
      ['clear', 'Clear the screen'],
      ['exit', 'Close the terminal'],
    ],
    footer: '↑ ↓ bring back earlier commands. Tab completes names.',
  },

  ls: {
    noFiles: (name: string) => `${name} has things to look at, not files. Try cd instead.`,
    missing: (path: string) => `ls: cannot access '${path}': No such file or directory`,
  },

  cd: {
    missing: (path: string) => `cd: ${path}: No such file or directory`,
    notDirectory: (path: string) => `cd: ${path}: Not a directory`,
    outside: "cd: past this point is my hard drive, and it's not open to visitors.",
    tooMany: 'cd: too many arguments',
  },

  whoami: [
    user,
    `(You're the visitor. This place belongs to ${site.name}, ${siteText.role}: ${siteText.tagline}.)`,
  ],

  contact: {
    lead: 'Email is the fastest way. I do read it.',
    rows: [
      [contactLabels.email, site.email],
      ...site.profiles.map((profile) => [profile.label, profile.href] as const),
    ] as readonly (readonly [string, string])[],
  },

  cat: {
    ghost: [
      "I'm the white ghost who lives on this site.",
      'Usual haunts: the home page, the AI CAD Workshop card, the contribution graph, the footer, and the 404 page.',
      "Poke me and I hop. I don't bite.",
    ],
    noFile: 'cat: I need a file name, for example cat ghost.txt',
    missing: (path: string) => `cat: ${path}: No such file or directory`,
    directory: (path: string) => `cat: ${path}: Is a directory`,
    notLoaded: (name: string) => `cat: ${name}: couldn't read the file this time. Reload the page and try again.`,
  },

  ghost: '(The ghost peeks up from the bottom of the window, looks at you, and ducks back down.)',

  feed: "Off to the fish tank. You'll have to do the feeding yourself, and the 3D aquarium only loads when you open it.",

  git: {
    head: 'HEAD -> main',
    tail: '(Those two lines are the sign-off in the footer. The real commit history is on GitHub.)',
    footer: siteText.footerNote,
    other: 'git: only git log works here. Everything else is on GitHub.',
  },

  pwd: `/home/${user}`,

  sudo: `${user} is not in the sudoers file. This incident will be reported to the ghost.`,
  rm: 'rm: this is a static site. Delete it, reload, and it comes right back.',
  unknown: (command: string) => `${command}: command not found (type help to see what's here)`,

  loadFailed: "The code for this command didn't load. Reload the page and try again.",

  helpMore: {
    groups: [
      {
        heading: 'Control the site:',
        rows: [
          ['sky night|now', 'Turn the sky to night / back to now'],
          ['sky <date>', 'Turn the sky to that day, same time of day'],
          ['sky meteor', 'Send one meteor across the sky'],
          ['moon', "Today's moon phase, plus rise and set times for the Sun and Moon"],
          ['open <project>', 'Open that project'],
          ['ghost goto <month/day>', 'Send the ghost in the grid to that day'],
          ['ghost sleep|wake', 'Put it to sleep / wake it up'],
          ['ghost hide', 'The ghost hides on the page; you go find it'],
          ['ghost hint', 'Ask which section it is hiding in'],
          ['flow play', 'Replay the workflow diagram'],
        ],
      },
      {
        heading: 'Things engineers type anyway:',
        rows: [
          ['neofetch', 'System info for this site'],
          ['cat projects/<project>', 'Project summary, tech used, and links'],
          ['cat llms.txt', 'A summary of this site for AI to read'],
          ['<install command>', 'Type one from a project card and it gets copied for you'],
          ['test', 'Check this page on the spot'],
          ['ghostsay <text>', 'Have the ghost say it for you'],
        ],
      },
    ],
    hint: "A few commands aren't listed. The ones you find show up in achievements.",
  },

  sky: {
    night: (time: string, place: string) => `Sky set to ${time} (${place}). Type sky now to come back to the present.`,
    now: 'The sky is back to the current time.',
    usage: 'sky takes night, now, meteor, or a date, for example sky night or sky 12/25',
    badDate: (text: string) => `sky: can't read "${text}" as a date. Use year-month-day or month/day, for example sky 2000-01-01`,
    outside: (from: string, to: string) => `The sky only goes from ${from} to ${to}.`,
    meteor: "One meteor, coming up. Watch the sky on either side of the name; it's gone in under a second.",
    meteorBright: 'Too bright to see a meteor. Try sky night first.',
    meteorStill: 'Reduced motion is on, so the meteor stays home.',
    meteorPaused: "The background animation is stopped, so the meteor can't take off.",
    unavailable: "This browser can't draw the home page sky (it needs WebGL 2), so this command gets the day off.",
    noNight: "It doesn't get fully dark at this location right now, so there is no night to show.",
  },

  man: {
    usage: 'man takes a command name, for example man sky',
    missing: (name: string) => `No manual entry for ${name}`,
  },

  date: {
    sky: (stamp: string, atTaichung: boolean) => `Sky: ${stamp}${atTaichung ? ', Taichung' : ''}`,
  },

  places: {
    taichung: 'Taichung, 24.15° N, 120.68° E',
    device: 'your location, device time zone',
  },

  moon: {
    heading: (place: string, stamp: string) => `${stamp} (${place})`,
    phase: (name: string, percent: string) => `Moon phase: ${name}, ${percent}% lit`,
    names: {
      new: 'new moon',
      waxingCrescent: 'waxing crescent',
      firstQuarter: 'first quarter',
      waxingGibbous: 'waxing gibbous',
      full: 'full moon',
      waningGibbous: 'waning gibbous',
      lastQuarter: 'last quarter',
      waningCrescent: 'waning crescent',
    },
    rows: { sunrise: 'Sunrise', sunset: 'Sunset', moonrise: 'Moonrise', moonset: 'Moonset' },
    none: 'none on this day',
    note: 'Same calculation as the sky controls on the home page. Rise and set times are estimated using standard atmospheric refraction and the upper limb of the Sun and Moon.',
  },

  open: {
    usage: 'open takes a project name, for example open annealbridge',
    going: (name: string) => `Opening ${name}.`,
    missing: (name: string) => `open: ${name}: no such project (try ls projects)`,
  },

  ghostCommand: {
    usage: 'ghost takes goto <month/day>, sleep, wake, hide, or hint. On its own, ghost peeks out right here.',
    noGrid: "This build has no contribution graph, so the ghost isn't living there today.",
    badDate: (text: string) => `ghost: can't read "${text}" as a date. Use month/day, for example ghost goto 12/1`,
    outside: (from: string, to: string) => `The grid only runs from ${from} to ${to}, and that day isn't in it.`,
    goto: (day: string) => `The ghost is flying to ${day}.`,
    sleep: 'The ghost went to sleep.',
    asleep: "It's already asleep.",
    wake: 'Waking the ghost.',
    awake: 'It was already awake. It gave a little hop to show it heard you.',
    still: "Reduced motion is on, so the ghost doesn't doze off and doesn't need waking.",
    hide: 'The ghost is hiding in some corner of this page. Click it when you find it. Stuck? ghost hint.',
    hideAgain: 'The ghost moved to a new hiding spot.',
    hint: (path: string) => `It's in ${path}. Take your time.`,
    notHiding: "The ghost isn't hiding right now. Type ghost hide to send it off.",
    found: 'You found the ghost. Type ghost hide to play again.',
    seek: {
      label: 'The hiding ghost',
      found: "You found me! I'll hide better next time.",
    },
  },

  flow: {
    play: 'Scrolling to the workflow diagram and playing it from the start.',
    still: 'Reduced motion is on, so the workflow diagram shows its finished state right away.',
    usage: 'flow takes one word, play: flow play',
    missing: 'There is no workflow diagram on this page.',
  },

  tour: {
    step: (at: number, total: number, text: string) => `${at}/${total} ${text} Enter runs it, q quits.`,
    steps: ['See the projects.', 'Open the first one.', 'Replay the workflow diagram.', 'Turn the sky to night.', 'Send a meteor.'],
    done: "That's the tour, and you ran every command yourself. help has more; achievements tracks Easter eggs.",
    ended: 'Tour over. Type tour to go again.',
    touch: "The tour needs the page and the keyboard side by side, and a touch screen can't fit both. Type help and pick something to try.",
  },

  neofetch: {
    art: ['   .-----.', '  /       \\', ' |  o   o  |', ' |         |', ' |         |', ' |/\\/\\/\\/\\/|'],
    title: `${user}@${host}`,
    rows: [
      ['OS', 'GitHub Pages'],
      ['Host', new URL(site.url).host],
      ['Framework', 'Astro (static output)'],
      ['UI', 'React (rendered at build time only)'],
      ['CSS', 'Tailwind CSS'],
      ['Language', 'TypeScript'],
      ['Sky', 'Astronomy Engine'],
      ['Font', 'System fonts + Cubic 11'],
      ['Shell', "The one you're using"],
      ['Theme', 'Dark'],
    ],
  },

  catProject: {
    stack: `${projectLabels.stack}${phrasing.colon}`,
    credits: `${projectLabels.credits}${phrasing.colon}`,
    links: `${projectLabels.links}${phrasing.colon}`,
  },

  listSeparator: phrasing.listSeparator,
  colon: phrasing.colon,

  install: {
    copied: (command: string) => `Copied "${command}". Paste it into your own terminal.`,
    manual: "The clipboard isn't available. Copy this line by hand:",
    cannot: `This terminal lives in a browser and can't install anything. The real commands are under "${collection.install}" on the project cards.`,
  },

  test: {
    heading: 'Checking this page:',
    pass: 'PASS',
    fail: 'FAIL',
    items: {
      anchors: 'Every in-page anchor has a matching id',
      images: 'Every image has alt text',
      h1: 'Exactly one h1 on the page',
      rel: 'Every external link has rel="noreferrer"',
      ids: 'No duplicate ids',
      headings: 'No skipped heading levels',
    },
    allPass: "All passed. This isn't the AI's self-report; the checks actually ran just now.",
    someFail: 'Some checks failed. The first few problems are listed above.',
  },

  ghostsay: {
    usage: 'ghostsay needs something to say, for example ghostsay hello',
    said: (text: string) => `The ghost says: "${text}"`,
    tooLong: (max: number) => `(Too long. The ghost only remembers the first ${max} characters.)`,
  },

  hidden: {
    vim: 'Trying to quit vim? :q does nothing here, but Esc really does close the terminal.',
    emacs: "emacs is a fine operating system, but it won't fit in this terminal.",
    nano: 'nano is a good choice. Too bad there are no files to edit here.',
    code: 'The editor is open on my computer, not in your browser.',
    env: ['# Real keys do not go on a public website.', 'GHOST=friendly', 'SECRETS=none'],
    claude:
      "Claude Code and Codex wrote most of the code for this site, but you can't reach them from here. The specs and acceptance criteria are still mine.",
    codex: "Codex had a hand in this too; the footer says so. It's not in this terminal today.",
    found: (name: string) => `(Easter egg found: ${name}. Type achievements to see your progress.)`,
  },

  achievements: {
    heading: (found: number, total: number) => `${found} of ${total} Easter eggs found`,
    names: {
      editor: "The editor you can't quit",
      dotfiles: 'Hidden files revealed',
      env: 'A peek at .env',
      claude: 'Calling Claude',
      codex: 'Calling Codex',
      seeker: 'Hide-and-seek with the ghost',
    },
    unknown: '???',
    memoryOnly: "(This browser can't save your progress, so it only lasts until you close this page.)",
  },

  consoleLog: {
    status: { pass: 'PASS', warn: 'WARN', fail: 'FAIL' },
    lines: {
      opened: 'Terminal opened',
      command: 'Ran a first command',
      tour: 'Finished the tour',
      ghost: 'Found the ghost',
      eggs: 'Found every Easter egg',
      sudo: 'Someone tried sudo',
      rm: 'rm did not work (good)',
    },
  },
} as const satisfies Localized<typeof zh.terminal>

export const consoleHint = {
  command: '$ test visitor',
  pass: terminal.test.pass,
  passed: ['Opened DevTools', 'Reads the console'],
  skip: 'SKIP',
  skipped: 'Terminal not opened yet (press / to open)',
} as const satisfies Localized<typeof zh.consoleHint>
