/**
 * English text for the home page sky: planet, constellation and deep-sky names, the controls and the observing panel.
 * Translated from src/data/sky.ts; every export keeps the same name and structure as the Traditional Chinese version.
 * Constellation keys are IAU three-letter abbreviations and must match the star catalog figures.
 */

import type { Localized } from '../content'
import type * as zh from '../sky'

export const planetNames = {
  Mercury: 'Mercury',
  Venus: 'Venus',
  Mars: 'Mars',
  Jupiter: 'Jupiter',
  Saturn: 'Saturn',
} as const satisfies Localized<typeof zh.planetNames>

export const constellationNames = {
  Ori: 'Orion',
  CMa: 'Canis Major',
  CMi: 'Canis Minor',
  Tau: 'Taurus',
  Gem: 'Gemini',
  Aur: 'Auriga',
  Per: 'Perseus',
  Ari: 'Aries',
  Cnc: 'Cancer',
  Leo: 'Leo',
  Vir: 'Virgo',
  Boo: 'Boötes',
  Crv: 'Corvus',
  Lib: 'Libra',
  Sco: 'Scorpius',
  Sgr: 'Sagittarius',
  Oph: 'Ophiuchus',
  Her: 'Hercules',
  CrB: 'Corona Borealis',
  Lyr: 'Lyra',
  Cyg: 'Cygnus',
  Aql: 'Aquila',
  Del: 'Delphinus',
  Cru: 'Crux',
  UMa: 'Ursa Major',
  Cas: 'Cassiopeia',
  Peg: 'Pegasus',
  And: 'Andromeda',
} as const satisfies Localized<typeof zh.constellationNames>

export const deepSkyNames = {
  M31: 'Andromeda Galaxy',
  M42: 'Orion Nebula',
  M45: 'Pleiades',
  M44: 'Beehive Cluster',
  DoubleCluster: 'Double Cluster',
  M8: 'Lagoon Nebula',
  M7: 'Ptolemy Cluster',
  OmegaCen: 'Omega Centauri',
  M13: 'Great Hercules Cluster',
} as const satisfies Localized<typeof zh.deepSkyNames>

/** Button text sits in a fixed-width slot (about 4.3em), so the label stays short. */
export const tonightLabels = {
  label: 'Tonight',
  play: "Play tonight's sky",
  pause: 'Pause',
} as const satisfies Localized<typeof zh.tonightLabels>

export const skyNote =
  'Rise and set times are estimated using standard atmospheric refraction and the upper limb of the Sun and Moon; paths can cross midnight. Stars, planets and the Milky Way are drawn at their real positions; the curve of the Earth and the sizes of the Sun, Moon and deep-sky objects are illustrative.' satisfies Localized<
    typeof zh.skyNote
  >

// Same layout as the Chinese file: the runtime groups are defined first, then composed into skyPanelText and skyScriptText.
const toggle = { show: 'Show sky controls', hide: 'Hide sky controls' } as const
const clock = { home: 'Taichung', away: 'Your location', deviceZone: 'Device time zone', adjust: ', adjust time' } as const
const paths = { open: 'Explore paths', close: 'Hide paths' } as const
const play = { play: 'Play one day', pause: 'Pause' } as const
const motion = { pause: 'Pause background', play: 'Play background' } as const
const locate = {
  home: 'Use my location',
  back: 'Back to Taichung',
  busy: 'Locating...',
  unsupported: "This browser doesn't support location access. Still showing Taichung.",
  located: "Recalculated for your location. Times use your device's time zone.",
  failed: "Couldn't get your location. Still showing Taichung.",
} as const
const status = {
  below: 'Below horizon',
  outside: 'Out of view',
  partial: 'Partly visible',
  zenith: 'Near zenith',
  above: 'Above horizon',
} as const
const position = { azimuth: 'Az ', apparent: 'Apparent alt ', geometric: 'Geometric alt ', lit: 'Lit ' } as const
const format = { zone: '{place} UTC{offset}', clock: '{place} {date} {time}', separator: ' · ' } as const

export const skyPanelText = {
  toggle,
  map: {
    pin: 'Taichung observing site, toggle the Taiwan map',
    title: 'Taiwan',
    north: 'N ↑',
    close: '×',
    closeLabel: 'Hide the Taiwan map',
    image: 'Coastline of Taiwan with north up; the dot marks the Taichung observing site',
    place: 'Taichung',
    coordinates: '24.15° N, 120.68° E',
  },
  bearings: { east: 'E', west: 'W' },
  clock,
  paths,
  play,
  range: 'Adjust observing time',
  ticks: ['00', '06', '12', '18', '24'],
  date: 'Observing date',
  time: 'Observing time',
  live: 'Now',
  motion,
  locate,
  sunrise: { label: 'Sunrise', title: 'First whole minute after sunrise on the selected date' },
  sunset: { label: 'Sunset', title: 'Last whole minute before sunset on the selected date' },
  scenes: [
    { label: 'Sun and Moon', at: '2026-12-14T16:50' },
    { label: 'Nearly full moon', at: '2026-12-24T20:50' },
    { label: 'Moon 22:35', at: '2026-12-22T22:35' },
    { label: 'Summer afternoon', at: '2026-06-21T16:50' },
  ],
  heading: 'Facing south · 260° of horizon',
  sun: 'Sun',
  moon: 'Moon',
  status,
  position,
  credits: 'Assets and licenses',
} as const satisfies Localized<typeof zh.skyPanelText>

export const skyScriptText = {
  toggle,
  clock,
  paths,
  play,
  motion,
  locate,
  status,
  position,
  format,
} as const satisfies Localized<typeof zh.skyScriptText>
