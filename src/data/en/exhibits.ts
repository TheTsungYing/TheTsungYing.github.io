/**
 * English text for the featured project exhibits.
 * Translated from src/data/exhibits.ts; every export keeps the same name and structure as the Traditional Chinese version.
 * Project descriptions, decisions and sources come from en/projects.ts.
 */

import type { Localized } from '../content'
import type * as zh from '../exhibits'

export const collection = {
  title: 'Featured projects',
  focus: 'Three things I care about',
  pass: 'PASS',
  cares: 'What I care about: ',
  related: 'Related projects',
  detail: 'Full project details',
  collapse: 'Collapse project',
  install: 'Try it yourself',
  copy: 'Copy',
  copyLabel: (name: string) => `Copy the ${name} command`,
  copied: 'Copied',
  copyFailed: 'Copy it manually',
  collapseLabel: (name: string) => `Collapse the ${name} project`,
} as const satisfies Localized<typeof zh.collection>

export const statusCopy = {
  label: 'Project status',
  passed: 'Checks passing',
  failed: 'Checks failing',
  updated: 'Last updated',
  released: 'Latest release',
  date: (month: number, day: number, year?: number) => {
    const name = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]
    return year === undefined ? `${name} ${day}` : `${name} ${day}, ${year}`
  },
} as const satisfies Localized<typeof zh.statusCopy>

export const tourCopy = {
  stage: 'Route sketch',
  replay: 'Replay route',
  title: 'Shortest route through four cities',
  help: 'Visit each city once, then return to A, where you started.',
  compare: 'Compare routes',
  best: 'Best',
  detour: 'Detour',
  missed: 'Missed stop',
  distance: 'Total distance',
  sample: 'View sample JSON',
  hint: 'Plan your own route',
  redo: 'Start over',
  cities: 'Plan your own route',
  goTo: (city: string) => `Go to ${city}`,
} as const satisfies Localized<typeof zh.tourCopy>

export const clipCopy = {
  width: 'Overall size',
  diameter: 'Seat diameter',
  opening: 'Slot width',
  stage: 'STEP read-back',
  modelAlt: '3D model of the desk cable clip. Drag or use the arrow keys to rotate it; press Home to reset the view.',
  drag: 'Drag to rotate',
  reset: 'Reset view',
  title: 'Desk cable clip',
  help: 'Pick a measurement to see where it is taken.',
  sizes: 'STEP measurement locations',
  unit: 'mm',
} as const satisfies Localized<typeof zh.clipCopy>

export const cacheCopy = {
  stage: 'Simulated countdown',
  remaining: 'Est. remaining',
  away: 'Away',
  replay: 'Replay',
  title: 'Is the cache still there?',
  help: 'Pick a scenario to skip ahead to the next message.',
  group: 'Choose a cache scenario',
  three: 'Away 3 min',
  six: 'Away 6 min',
  miss: 'Cache break',
  advanced: 'Advanced simulation',
  idle: 'Idle time',
  zeroMark: '0 min',
  twoMark: '2 min',
  fourMark: '4 min',
  sixMark: '6 min',
  next: 'Simulated result of the next request',
  hit: '99% hit',
  missed: 'Miss',
  lifetime: 'Est. lifetime after request',
  reads: 'Cache reads',
  writes: 'Cache writes',
} as const satisfies Localized<typeof zh.cacheCopy>

export const tankCopy = {
  posterAlt: "BettaByte's blue betta swimming past driftwood and plants",
  videoAlt: 'An 8-second silent preview of the betta swimming in its aquarium',
  film: 'Screen recording',
  title: 'Poke the betta',
  help: 'Drop food on the surface or tap the glass. See what it notices and where it decides to swim.',
  enter: 'Enter the interactive aquarium',
  note: 'The 3D model loads only when you open it',
  gallery: 'View original project screenshots',
  day: 'Day',
  dusk: 'Dusk',
  night: 'Night',
  question: 'How will it react?',
  hint: 'Try feeding the betta or tapping the glass, and watch how it reacts.',
  feed: 'Feed',
  tap: 'Tap glass',
  behavior: 'Current behavior',
  ready: 'Getting ready',
  sense: 'Senses',
  waiting: 'Waiting to start',
  reset: 'Start over',
  back: 'Back to the video preview',
} as const satisfies Localized<typeof zh.tankCopy>

export const routeResults = {
  best: 'Confirmed by exhaustive search; meets every constraint.',
  matched: 'As short as the best route; passes validation.',
  detour: 'Meets the constraints, but is {extra} units longer than the best route.',
  missed: 'Visits {again} twice and misses {missing}; fails validation.',
  early: 'Returns to A too early and misses {missing}; fails validation.',
  start: 'You start at A. Pick the next city.',
  left: '{count} more cities to go.',
  last: 'One more city, then back to A.',
  describe: '{route}, legs {legs}, total distance {total}',
  joins: { route: ' to ', legs: ', ', cities: ' and ' },
} as const satisfies Localized<typeof zh.routeResults>

export const clipFallback = {
  alt: 'Delivery preview of the desk cable clip',
  note: 'Delivery preview and dimensions read back from the STEP file',
} as const satisfies Localized<typeof zh.clipFallback>

export const cacheResult = {
  labels: { fresh: 'Likely fresh', warn: 'Expiring soon', alert: 'Expiry alert', expired: 'Likely expired' },
  duration: { whole: '{minutes} min', mixed: '{minutes} min {seconds} s' },
  spokenDuration: {
    whole: { one: '{minutes} minute', other: '{minutes} minutes' },
    mixed: { one: '{minutes} minute {rest}', other: '{minutes} minutes {rest}' },
    seconds: { one: '{seconds} second', other: '{seconds} seconds' },
  },
  tokens: '{count} tokens',
  rewrite: 'Cache broke; it needs rewriting',
  extended: 'Still a hit; now estimating 1 hour',
  hit: 'Cache hit; earlier content reused',
  missAfterSix: 'Same 6 minutes away, but this time nothing was read from the cache. The earlier content has to be written again.',
  missAfterTimeout: 'This time nothing was read from the cache. The earlier content has to be written again.',
  miss: 'This request did not read from the cache and has to write it again. Idle time alone cannot tell why.',
  extendedNote:
    'Past the original 5-minute estimate, the request still reads most of the earlier content, so the plugin extends the estimated lifetime.',
  boundary: 'Still within the buffer around the 5-minute expiry, so the plugin keeps the original estimate.',
  hitNote: 'This request reads the earlier conversation from the cache and only writes the new content.',
  hour: '1 hour',
  defaultTtl: '5 minutes',
  running: 'Fast-forwarding…',
  intro: 'The plugin starts by estimating that the cache lasts 5 minutes.',
} as const satisfies Localized<typeof zh.cacheResult>

export const fishBehavior = {
  explore: 'Exploring',
  hover: 'Hovering',
  look: 'Looking around',
  dash: 'Darting',
  rest: 'Resting',
  watch: 'Watching the cursor',
  investigate: 'Investigating',
  wary: 'Keeping its distance',
  surface: 'Surfacing for air',
  eat: 'Going for food',
  forage: 'Foraging',
  sleep: 'Sleeping',
  hide: 'Hiding',
  beg: 'Begging for food',
  nest: 'Building a bubble nest',
  startle: 'Fleeing in fright',
} as const satisfies Localized<typeof zh.fishBehavior>

export const tankState = {
  panorama: 'Wide view',
  closeup: 'Close-up',
  tapped: 'Felt a tap',
  food: 'Spotted food',
  seen: 'Saw the cursor',
  felt: 'Lateral line: movement',
  nothing: 'Nothing noticed',
  observing: 'Observing',
  replay: 'Replay video',
  play: 'Play video',
  pause: 'Pause video',
  resume: 'Resume',
  stop: 'Pause',
  unsupported: '3D is not available here; the video and original screenshots still work.',
  failed: 'The aquarium failed to load. Please try again later.',
  preparing: 'Preparing the aquarium…',
  loading: 'Loading the 3D model',
  liveAlt: 'Live simulation of the betta. Use the Feed and Tap glass buttons to interact.',
  full: 'Still food in the water',
  fed: 'Food dropped',
  tap: 'Tapped the glass',
  reset: 'Back to the start',
  alt: (scene: string) => `Original BettaByte screenshot of the aquarium (${scene.toLowerCase()})`,
} as const satisfies Localized<typeof zh.tankState>
