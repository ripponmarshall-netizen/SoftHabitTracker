// What the app knows, and the only ways to change it. Pure: no browser calls,
// so `node --test` can check it. Every function returns a new state.
//
// Two promises the rest of the app relies on:
// - Nothing counts against anyone. There is no "missed" state anywhere: a
//   habit with no tick is simply not ticked.
// - Days together only go up. They count days when both people checked in, and
//   a check-in can be changed but never taken away.

export const MAX_HABITS = 5

export const MOODS = [
  { id: 'good', label: 'Good' },
  { id: 'okay', label: 'Managing' },
  { id: 'rough', label: 'Rough' },
  { id: 'resting', label: 'Resting' },
]
export const moodLabel = (id) => MOODS.find((m) => m.id === id)?.label ?? ''

/** The local calendar day as yyyy-mm-dd (never UTC: evenings in Jamaica are tomorrow there). */
export function isoDay(d = new Date()) {
  const two = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
export function parseDay(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(iso, n) {
  const d = parseDay(iso)
  d.setDate(d.getDate() + n)
  return isoDay(d)
}
/** Monday of that day's week. */
export const weekStart = (iso) => addDays(iso, -((parseDay(iso).getDay() + 6) % 7))

export function greeting(name, hour = new Date().getHours()) {
  const part = hour < 4 ? 'Hello' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}

/** The habits planned for a day, in order. `days` is null (every day) or a list of weekdays, 0 = Sunday. */
export function habitsFor(state, day) {
  const wd = parseDay(day).getDay()
  return state.habits.filter((h) => !h.days || h.days.includes(wd))
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export function daysText(days) {
  if (!days || days.length === 7) return 'Every day'
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => DAY_NAMES[d]).join(', ')
}

/** 'done', 'small' (a smaller version, which counts just the same), 'rest' (not today) or undefined. */
export const tickOf = (state, day, habitId) => state.ticks[day]?.[habitId]
export const isDone = (t) => t === 'done' || t === 'small'

export function setTick(state, day, habitId, value) {
  const today = { ...state.ticks[day] }
  if (value) today[habitId] = value
  else delete today[habitId]
  return { ...state, ticks: { ...state.ticks, [day]: today } }
}

/** True when everything planned was either done or set aside, and at least one was done. */
export function dayComplete(state, day) {
  const list = habitsFor(state, day).map((h) => tickOf(state, day, h.id))
  return list.length > 0 && list.every(Boolean) && list.some(isDone)
}

export function checkIn(state, day, who, mood, line = '') {
  const entry = { mood, line: line.trim().slice(0, 140) }
  return { ...state, checkins: { ...state.checkins, [day]: { ...state.checkins[day], [who]: entry } } }
}
export const checkinOf = (state, day, who) => state.checkins[day]?.[who]
export const wasTogether = (state, day) => Boolean(state.checkins[day]?.me && state.checkins[day]?.friend)
export const daysTogether = (state) => Object.keys(state.checkins).filter((d) => wasTogether(state, d)).length

/** Four weeks of days, Monday first, ending with this week. */
export function fourWeeks(today) {
  const first = addDays(weekStart(today), -21)
  return Array.from({ length: 28 }, (_, i) => addDays(first, i))
}

export function addHabit(state, habit) {
  const name = (habit.name || '').trim().slice(0, 40)
  if (!name || typeof habit.shared !== 'boolean' || state.habits.length >= MAX_HABITS) return state
  const id = habit.id || `h${Math.random().toString(36).slice(2, 9)}`
  const days = habit.days?.length && habit.days.length < 7 ? habit.days : null
  return { ...state, habits: [...state.habits, { id, name, icon: habit.icon || 'heart', days, shared: habit.shared }] }
}
export const editHabit = (state, id, patch) => ({ ...state, habits: state.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) })
export const removeHabit = (state, id) => ({ ...state, habits: state.habits.filter((h) => h.id !== id) })

export function sendNote(state, from, text, at = Date.now()) {
  const clean = (text || '').trim().slice(0, 140)
  if (!clean) return state
  return { ...state, notes: [...state.notes, { id: `${at}-${state.notes.length}`, from, text: clean, at }] }
}

export const setBreak = (state, on) => ({ ...state, onBreak: Boolean(on) })
export const setStyle = (state, style) => ({ ...state, me: { ...state.me, style } })
