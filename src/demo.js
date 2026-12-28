// Made-up people and days, so the look can be tried before any accounts exist.
// This file goes when the Neon version of the store arrives. Nobody here is real.
import { addDays, isoDay } from './store.js'

export const SCENES = [
  ['morning', 'Morning'],
  ['both', 'Both here'],
  ['quiet', 'Kerry’s quiet'],
  ['break', 'On a break'],
  ['new', 'First day'],
]

export const READY_NOTES = {
  gentle: ['Thinking of you', 'Proud of you', 'No rush today', 'I’m here if you need me'],
  direct: ['Ready when you are', 'You’ve got this one', 'Ten minutes, then rest', 'Proud of you'],
  funny: ['Your shoes miss you', 'Walk now, gossip after', 'Even a likkle bit counts', 'Proud of you'],
}

export function scene(name = 'morning', now = new Date()) {
  const today = isoDay(now)
  const checkins = {}
  // Twelve days together over the last three weeks or so.
  for (const back of [1, 2, 4, 5, 7, 8, 9, 11, 14, 15, 17, 18]) {
    checkins[addDays(today, -back)] = { me: { mood: 'good', line: '' }, friend: { mood: 'okay', line: '' } }
  }
  const at = now.getTime()
  const state = {
    v: 1,
    scene: name,
    me: { name: 'Simone', style: 'gentle' },
    friend: { name: 'Kerry', style: 'funny', away: 0 },
    habits: [
      { id: 'walk', name: 'Morning walk', icon: 'walk', days: null, shared: true },
      { id: 'read', name: 'Read a few pages', icon: 'book', days: null, shared: false },
      { id: 'stretch', name: 'Stretch before bed', icon: 'moon', days: null, shared: true },
    ],
    ticks: { [today]: { walk: 'done' } },
    checkins,
    friendHabits: [
      { id: 'k1', name: 'Lunch away from the desk', icon: 'leaf', done: true },
      { id: 'k2', name: 'Evening walk', icon: 'walk', done: false },
    ],
    notes: [
      { id: 'n1', from: 'friend', text: 'You showed up yesterday. Love that', at: at - 26 * 3600e3 },
      { id: 'n2', from: 'me', text: 'Even a likkle bit counts', at: at - 22 * 3600e3 },
      { id: 'n3', from: 'friend', text: 'Thinking of you this morning', at: at - 2 * 3600e3 },
    ],
    onBreak: false,
  }
  const kerry = { mood: 'okay', line: 'Slow start, but I’m up and out.' }
  if (name === 'morning') checkins[today] = { friend: kerry }
  if (name === 'both') {
    checkins[today] = { me: { mood: 'good', line: 'Walk done before the rain.' }, friend: kerry }
    state.ticks[today] = { walk: 'done', read: 'small', stretch: 'done' }
  }
  if (name === 'quiet') {
    state.friend.away = 3
    state.friendHabits = []
    for (const back of [1, 2]) delete checkins[addDays(today, -back)]
    checkins[today] = { me: { mood: 'good', line: '' } }
  }
  if (name === 'break') {
    checkins[today] = { friend: kerry }
    state.onBreak = true
  }
  if (name === 'new') {
    for (const d of Object.keys(checkins)) delete checkins[d]
    state.habits = []
    state.ticks = {}
    state.friendHabits = []
    state.notes = []
  }
  return state
}

/** The made-up friend answers a note a little later. */
export const REPLY = 'Needed that. Thank you'
