/**
 * English text for the GitHub contribution graph at the end of the approach section, and the lines of the ghost
 * that lives in it. Translated from src/data/activity.ts; the lines never mention any repo name.
 */

import type { Localized } from '../content'
import type * as zh from '../activity'

export const activityCopy = {
  summary: (total: string) => `${total} contributions on GitHub in the last six months`,
  note: 'Includes private repo activity',
  legendLess: 'Less',
  legendMore: 'More',
  alt: (from: string, to: string, total: string) =>
    `GitHub contribution graph from ${from} to ${to}: ${total} contributions, including private repos`,
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  day: (month: number, date: number, weekday: string, count: number) =>
    `${weekday} ${month}/${date} · ${count} ${count === 1 ? 'contribution' : 'contributions'}`,
} as const satisfies Localized<typeof zh.activityCopy>

export const ghostLines = {
  today: ["Today's count is still going up.", "Today's square. Still warm."],
  todayEmpty: ["Today's square is still empty. Maybe later.", "Nothing yet today. I'll do my rounds first."],
  lastDay: ['The data stops here until the next rebuild.', 'Newest square. Past this, I know as much as you do.'],
  peak: ['Six-month high. That day went either very well or very badly.', 'This square is the crown jewel of the place.'],
  friday: [
    'Busy for a Friday. Must be trying to wrap up before the weekend.',
    'Big Friday push. Monday we find out whether the tests went red.',
  ],
  emptyStreak: (days: number) => [
    `${days} blank days in a row. Not slacking. Thinking about specs.`,
    `I napped in the grid for ${days} days. Nobody bothered me.`,
  ],
  empty: ['Blank day. The keyboard took the day off.', 'Zero. Resting is part of development too.'],
  low: ['A small fix still counts as a square.', 'In and out. Very efficient.'],
  mid: ['Business as usual.', 'A steady day. Nothing to report.'],
  high: ['The AI agents were busy that day.', 'Busy day. My eyes are tired from reviewing.'],
  poke: ['Hey!', "Don't poke me, I'm reading the data.", 'Ouch... okay, not really.'],
  pokeAgain: ['Again?', "Poke me again and I'll get mad."],
  hide: ["Hmph. I'm not talking to you.", "I'm hiding. You can't find me."],
  hiddenPoke: ["I'm not here.", '...'],
  back: ["Fine, you're forgiven.", 'All better. Back to my rounds.'],
  sleep: 'z z z',
  wake: ["I wasn't asleep, I was thinking.", 'Hm? I was just dreaming about a merge conflict.'],
  drag: ['Hey hey hey, put me down.', 'Where are you taking me?'],
} as const satisfies Localized<typeof zh.ghostLines>
