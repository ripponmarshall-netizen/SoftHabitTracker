// The whole state and every change to it, as pure functions: state in, new state
// out. Nothing here touches the screen or the phone's storage.
//
// Days are the phone's own calendar days, written '2026-12-28'. Never UTC: at
// 8 pm in Jamaica the UTC date is already tomorrow.
//
// The streak, in one place:
//   - A day has a goal: how many ticks make a full day. Soft is half of the
//     day's list, medium three quarters, hard all of it.
//   - The day adds ticks / goal to the streak, up to 1.
//   - The plant is the streak: fully grown after as many full days as chosen.
//   - Every seven full days a flower opens on it and joins the collection.
//   - Soft and medium: a missed day adds nothing, and the streak waits.
//   - Hard: a day that ends below its goal starts the streak again from zero.
//     Collected flowers stay. Ticking that day late brings the streak back.
//     A day with nothing on the list is never a miss, nor is today.
//   - A habit can ask for more than one time a day. It counts as a tick once all are done.
//   - A planned pause takes its days off the list, so none of them can be a miss.

import { FLOWER_IDS } from './flowers.js'

export const MIN_DAYS = 30
export const MAX_DAYS = 75
export const BLOOM_EVERY = 7
export const MAX_TIMES = 12
export const MAX_PAUSE = 30
export const LEVELS = {
  soft: { name: 'Soft', share: 0.5, line: 'Half of your list makes a full day. Miss a day and your streak waits for you.' },
  medium: { name: 'Medium', share: 0.75, line: 'Three quarters of your list makes a full day. Miss a day and your streak waits for you.' },
  hard: { name: 'Hard', share: 1, line: 'Your whole list, every day. Miss any of it and your streak and plant start again. Collected flowers and planned pauses are safe.' },
}
export const TIMES = [['morning', 'Morning'], ['any', 'Anytime'], ['evening', 'Evening']]
export const COLOURS = ['coral', 'sage', 'blue', 'plum', 'butter']
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const TINY = 1e-6

// ---------------------------------------------------------------- days

const two = (v) => String(v).padStart(2, '0')
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
export const parseDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const addDays = (iso, k) => { const d = parseDay(iso); d.setDate(d.getDate() + k); return isoDay(d) }
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5)
export const greeting = (h) => (h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')

export function daysText(days) {
  const k = [...days].sort().join('')
  if (days.length === 7) return 'Every day'
  if (k === '12345') return 'Weekdays'
  if (k === '06') return 'Weekends'
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => names[d]).join(', ')
}

// ---------------------------------------------------------------- state

/**
 * plan: how the streak is counted.
 *   grown0, total0, left, missed0  how the rest of the growth is spread after a change of length; see `streak`
 *   strictFrom  the first day a miss starts the streak again, or null when misses only wait
 *   told        the last miss the person has been told about
 *   next        a flower given back by undoing a tick, so the same one opens again
 * habits: `times` is how often a day, 1 for a single tick.
 * days: { done: [habit ids], goal, over, counts }. `over` is set once the day has passed.
 *   counts  { habit id: how many so far }, only for habits with more than one time a day
 * pauses: [{ from, to }], where `to` is the first day back.
 * got: every flower that opened, as { id, on, g, plant, seen }.
 */
const newPlan = ({ days, level }, today, total0 = 0) => ({ start: today, days, level, grown0: 0, total0, left: days, missed0: '', strictFrom: level === 'hard' ? today : null, told: '', next: null })

// Raised when an older app would lose something by reading this. See `take` in cloud.js.
export const VERSION = 3
const newId = () => Math.random().toString(36).slice(2, 12)
export const start = ({ days, level, habits }, today) => ({
  v: VERSION,
  id: newId(), // tells a plant from one started over from nothing
  plan: newPlan({ days, level }, today),
  habits: habits.map((h, i) => makeHabit(h, `h${i + 1}`, today)),
  days: {},
  got: [],
  seen: 0,
  shelf: [],
  pauses: [],
})
const asTimes = (v) => (Number.isInteger(v) ? Math.min(MAX_TIMES, Math.max(1, v)) : 1)
const makeHabit = (h, id, today) => ({ id, name: h.name.trim(), icon: h.icon, colour: h.colour, when: h.when, days: h.days, times: asTimes(h.times), from: today, to: null })

/** The pause a day falls in, if any. */
export const pauseOn = (s, iso) => s.pauses.find((p) => p.from <= iso && iso < p.to)

/** The habits on the list for one day. A paused day has none. */
export const habitsFor = (s, iso) => {
  if (pauseOn(s, iso)) return []
  const wd = parseDay(iso).getDay()
  return s.habits.filter((h) => h.from <= iso && (!h.to || iso < h.to) && h.days.includes(wd))
}
export const doneOn = (s, iso) => s.days[iso]?.done || []
/** How many times a habit was done that day, up to its `times`. */
export const countOn = (s, iso, h) => (doneOn(s, iso).includes(h.id) ? h.times : Math.min(h.times - 1, s.days[iso]?.counts?.[h.id] || 0))
const goalFor = (count, level) => (count ? Math.max(1, Math.ceil(count * LEVELS[level].share - 1e-9)) : 0)

/** How many ticks make a full day. Once a day has a tick its goal can only get easier. */
export function goalOn(s, iso) {
  const kept = s.days[iso]
  if (kept?.over) return kept.goal
  const now = goalFor(habitsFor(s, iso).length, s.plan.level)
  return kept?.goal ? Math.min(kept.goal, now || kept.goal) : now
}
/** What a day adds to the streak, 0 to 1. */
export const dayGrowth = (s, iso) => {
  const d = s.days[iso]
  return d?.done.length ? Math.min(1, d.done.length / Math.max(1, d.goal)) : 0
}

/** The last day that broke the streak on hard, or ''. */
export const lastMiss = (s) => {
  const from = s.plan.strictFrom
  if (!from) return ''
  return Object.keys(s.days).reduce((last, iso) => {
    const d = s.days[iso]
    return iso >= from && iso >= s.plan.start && d.over && d.goal > 0 && d.done.length < d.goal && iso > last && !pauseOn(s, iso) ? iso : last
  }, '')
}
/** The streak now: { days: full days in it, g: how grown the plant is, 0 to 1, miss }. */
export function streak(s) {
  const { days, grown0, total0, left, missed0, start: from } = s.plan
  const miss = lastMiss(s)
  const total = Object.keys(s.days).reduce((sum, iso) => (iso >= from && iso > miss ? sum + dayGrowth(s, iso) : sum), 0)
  const again = miss > missed0 // everything before the miss is gone, an earlier change of length included
  const g = again ? total / days : grown0 + ((total - total0) * (1 - grown0)) / left
  const grown = again ? total : days - left + total - total0
  return { total, miss, days: Math.min(days, Math.max(0, grown)), g: g > 1 - TINY ? 1 : Math.max(0, g) }
}
export const growth = (s) => streak(s).g
export const grownDays = (s) => streak(s).days
export const daysToGo = (s) => Math.max(0, Math.ceil(s.plan.days - grownDays(s) - TINY))
export const wholeDays = (s) => Math.floor(grownDays(s) + TINY)

/** Writes down what each past day asked for, so later edits can't turn an old day into a miss. */
export function closeDays(s, today) {
  const days = { ...s.days }
  let changed = false
  for (let iso = s.plan.start; iso < today; iso = addDays(iso, 1)) {
    if (days[iso]?.over) continue
    days[iso] = { ...days[iso], done: doneOn(s, iso), goal: days[iso]?.goal || goalOn(s, iso), over: true }
    changed = true
  }
  return changed ? { ...s, days } : s
}

/** Writes one day's ticks and counts, and lets flowers follow. */
function putDay(s, iso, done, counts, today, random) {
  const was = s.days[iso] || { done: [], goal: 0 }
  const some = Object.keys(counts).length > 0
  const days = { ...s.days }
  if (was.over) days[iso] = { done, goal: done.length ? was.goal || 1 : was.goal, over: true }
  // The goal is only set by a finished habit, so a day that is just begun can still change freely.
  else if (done.length || some) days[iso] = { done, goal: done.length ? Math.max(1, goalOn(s, iso)) : 0 }
  else delete days[iso]
  if (some && days[iso]) days[iso].counts = counts
  return bloom({ ...s, days }, today, random)
}

/** Sets how many times a habit was done on a day. The last one is what ticks it. */
export function setCount(s, iso, id, count, today = isoDay(), random = Math.random) {
  const h = s.habits.find((x) => x.id === id)
  if (iso > today || !h) return s
  const n = Math.min(h.times, Math.max(0, count))
  const was = doneOn(s, iso)
  const on = n >= h.times
  if (n === countOn(s, iso, h)) return s
  const counts = { ...s.days[iso]?.counts }
  if (n > 0 && h.times > 1) counts[id] = n
  else delete counts[id]
  return putDay(s, iso, on === was.includes(id) ? was : on ? [...was, id] : was.filter((x) => x !== id), counts, today, random)
}
/** All of a habit at once, or none of it. */
export const setTick = (s, iso, id, on, today = isoDay(), random = Math.random) => setCount(s, iso, id, on ? MAX_TIMES : 0, today, random)

// ---------------------------------------------------------------- pausing

/** The pause that is on now or still to come. There is only ever one. */
export const pauseAhead = (s, today) => s.pauses.find((p) => p.to > today) || null
/** What is left of the pauses once the one now or ahead is taken off from today. */
const pausesPast = (s, today) => s.pauses.filter((p) => p.from < today).map((p) => (p.to > today ? { from: p.from, to: today } : p))

/** Plans a pause, or changes the one there is. Days already paused stay paused, and it can't reach back. */
export function planPause(s, from, days, today) {
  const first = from < today ? today : from
  const to = addDays(first, Math.min(MAX_PAUSE, Math.max(1, days)))
  const past = pausesPast(s, today)
  const last = past[past.length - 1]
  const joined = last && last.to === first ? [...past.slice(0, -1), { from: last.from, to }] : [...past, { from: first, to }]
  return { ...s, pauses: joined }
}
/** Back early, or not going after all. Today is on the list again. */
export const endPause = (s, today) => ({ ...s, pauses: pausesPast(s, today) })

// ---------------------------------------------------------------- flowers

/** The flowers open on the plant now: the ones from this streak. */
export const onPlant = (s) => { const miss = lastMiss(s); return s.got.filter((f) => f.plant === s.plan.start && f.on > miss) }
export const flowersDue = (s) => Math.floor((grownDays(s) + TINY) / BLOOM_EVERY)
/** Full days until the next flower, or null if the plant will be fully grown first. */
export const daysToFlower = (s) => {
  const at = (flowersDue(s) + 1) * BLOOM_EVERY
  return at > s.plan.days || growth(s) >= 1 ? null : Math.ceil(at - grownDays(s) - TINY)
}
/** How far along the next bud is, 0 to 1. It shows in the last three days. */
export const budNow = (s) => (daysToFlower(s) === null ? 0 : Math.max(0, 1 - ((flowersDue(s) + 1) * BLOOM_EVERY - grownDays(s)) / 3))
export const collected = (s) => new Set(s.got.map((f) => f.id))

/** Opens a flower for every seven full days, or takes the newest back after an undo. */
export function bloom(s, today, random = Math.random) {
  const due = flowersDue(s)
  let { got, plan } = s
  let here = onPlant(s).length
  const g = growth(s)
  while (here < due) {
    const have = new Set(got.map((f) => f.id))
    const fresh = FLOWER_IDS.filter((id) => !have.has(id))
    const pool = fresh.length ? fresh : FLOWER_IDS
    const id = plan.next && pool.includes(plan.next) ? plan.next : pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]
    got = [...got, { id, on: today, g, plant: plan.start, seen: false }]
    plan = { ...plan, next: null }
    here++
  }
  while (here > due) {
    const newest = got.map((f) => f.plant).lastIndexOf(plan.start)
    plan = { ...plan, next: got[newest].id }
    got = got.filter((_, i) => i !== newest)
    here--
  }
  return got === s.got ? s : { ...s, got, plan }
}
export const seeFlowers = (s) => (s.got.some((f) => !f.seen) ? { ...s, got: s.got.map((f) => (f.seen ? f : { ...f, seen: true })) } : s)

// ---------------------------------------------------------------- changing things

/** Today follows a shorter list, or fewer times a day, at once. So a day can be full without another tick. */
const ease = (s, today, random) => {
  const reached = s.habits.find((h) => !doneOn(s, today).includes(h.id) && (s.days[today]?.counts?.[h.id] || 0) >= h.times)
  if (reached) return ease(setTick(s, today, reached.id, true, today, random), today, random)
  const d = s.days[today]
  if (!d || d.over || !d.done.length) return s
  const goal = goalOn(s, today)
  return goal === d.goal ? s : bloom({ ...s, days: { ...s.days, [today]: { ...d, goal } } }, today, random)
}
export const addHabit = (s, h, today) => {
  const id = `h${1 + Math.max(0, ...s.habits.map((x) => Number(x.id.slice(1)) || 0))}`
  return { ...s, habits: [...s.habits, makeHabit(h, id, today)] }
}
/** Changes a habit. If it now asks for more times a day, what was done today is counted towards the new number. */
export function editHabit(s, id, change, today = isoDay(), random) {
  const was = s.habits.find((h) => h.id === id)
  const next = { ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, ...change, name: (change.name ?? h.name).trim(), times: asTimes(change.times ?? h.times) } : h)) }
  const more = was && doneOn(s, today).includes(id) && !s.days[today].over && asTimes(change.times ?? was.times) > was.times
  return ease(more ? setCount(next, today, id, was.times, today, random) : next, today, random)
}
/** Off the list from today. What it already gave the plant stays. */
export const removeHabit = (s, id, today, random) => ease({ ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, to: today } : h)) }, today, random)

/** Hard counts misses from the day it is picked, or from the next if today was already begun
 *  under an easier goal. Leaving hard keeps the streak as it is. */
export function setLevel(s, level, today, random) {
  if (level === s.plan.level) return s
  if (level === 'hard') return { ...s, plan: { ...s.plan, level, strictFrom: s.days[today] ? addDays(today, 1) : today } }
  const now = streak(s)
  const left = Math.max(TINY, s.plan.days - now.days)
  const soft = { ...s, plan: { ...s.plan, level, strictFrom: null, grown0: now.g, left, missed0: '' } }
  // Days from before a miss must not come back, so the count starts from what the new rule sees.
  const plan = { ...soft.plan, total0: Object.keys(s.days).reduce((sum, iso) => (iso >= s.plan.start ? sum + dayGrowth(s, iso) : sum), 0) }
  const kept = new Set(onPlant(s))
  return ease({ ...soft, plan, got: s.got.map((f) => (f.plant === s.plan.start && !kept.has(f) ? { ...f, plant: `${f.plant}/ended` } : f)) }, today, random)
}

/** The shortest period that still leaves the plant something to grow. */
export const minDays = (s) => Math.max(MIN_DAYS, 5 * Math.ceil((wholeDays(s) + 1) / 5))
/** A longer or shorter period. The plant keeps its size; only the rest of the way changes. */
export function setDays(s, days) {
  const now = streak(s)
  const left = days - now.days
  if (left <= 0 || now.g >= 1) return s
  return { ...s, plan: { ...s.plan, days, grown0: now.g, total0: now.total, left, missed0: now.miss } }
}

/** Puts a finished plant on the shelf and starts a seedling with the same habits. */
export function nextPlant(s, { days, level }, today) {
  return {
    ...s,
    shelf: [...s.shelf, { from: s.plan.start, to: today, days: s.plan.days, level: s.plan.level, flowers: onPlant(s).map(({ id, g }) => ({ id, g })) }],
    got: s.got.map((f) => (f.plant === today ? { ...f, plant: `${today}/ended` } : f)),
    plan: newPlan({ days, level }, today, dayGrowth(s, today)),
    seen: 0,
  }
}

// ---------------------------------------------------------------- numbers for the second page

export function numbers(s, today) {
  const list = []
  for (let iso = s.plan.start; iso <= today; iso = addDays(iso, 1)) {
    const done = doneOn(s, iso)
    list.push({ iso, asked: Math.max(habitsFor(s, iso).length, done.length), done: done.length, growth: dayGrowth(s, iso), paused: Boolean(pauseOn(s, iso)) })
  }
  const habits = s.habits.filter((h) => !h.to).map((h) => {
    const days = list.filter((d) => habitsFor(s, d.iso).includes(h) || doneOn(s, d.iso).includes(h.id))
    // Today only counts once it is ticked: the day isn't over.
    const counted = days.filter((d) => d.iso < today || doneOn(s, d.iso).includes(h.id))
    return { habit: h, done: counted.filter((d) => doneOn(s, d.iso).includes(h.id)).length, of: counted.length }
  })
  const week = [1, 2, 3, 4, 5, 6, 0].map((wd) => {
    const past = list.filter((d) => parseDay(d.iso).getDay() === wd && d.asked && (d.iso < today || d.done))
    const asked = past.reduce((a, d) => a + d.asked, 0)
    return { wd, share: asked ? past.reduce((a, d) => a + d.done, 0) / asked : null }
  })
  return { list, habits, week, full: list.filter((d) => d.growth >= 1 - TINY).length, ticks: list.reduce((a, d) => a + d.done, 0) }
}

// ---------------------------------------------------------------- backup, and reading what was saved

export const toBackup = (s) => JSON.stringify({ app: 'soft-habits', saved: isoDay(), state: s })

const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)
const num = (v) => typeof v === 'number' && Number.isFinite(v)
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')
/** The state in a backup, or null if it isn't one of ours. */
export function fromBackup(raw, today) {
  try { return clean(JSON.parse(raw).state, today) } catch { return null }
}
/**
 * Checks what was saved and brings older versions up to date. Unknown fields are left out.
 * Version 1 had no flowers and no reset on hard. Its growth is kept, and a plant already on
 * hard only counts misses from the day it is first opened here. Version 2 had no times a day
 * and no pauses: every habit it saved is one tick, as it was.
 */
export function clean(s, today = isoDay()) {
  try {
    const p = s.plan
    if (!isDay(p.start) || !num(p.days) || p.days < 1 || p.days > 400 || !LEVELS[p.level] || !num(p.grown0) || !num(p.total0) || !num(p.left) || p.left <= 0) return null
    const habits = s.habits.map((h) => {
      if (typeof h.id !== 'string' || typeof h.name !== 'string' || !isDay(h.from) || !Array.isArray(h.days)) throw 0
      return {
        id: h.id, name: h.name.slice(0, 60), icon: String(h.icon), colour: COLOURS.includes(h.colour) ? h.colour : 'coral',
        when: TIMES.some(([k]) => k === h.when) ? h.when : 'any', days: h.days.filter((d) => d >= 0 && d <= 6), times: asTimes(h.times), from: h.from, to: isDay(h.to) ? h.to : null,
      }
    })
    const days = {}
    for (const [iso, d] of Object.entries(s.days)) {
      if (!isDay(iso) || !Array.isArray(d.done) || !num(d.goal)) continue
      const done = [...new Set(d.done.filter((x) => typeof x === 'string'))]
      const counts = Object.fromEntries(Object.entries(d.counts || {}).filter(([, n]) => Number.isInteger(n) && n > 0).map(([id, n]) => [id, Math.min(MAX_TIMES, n)]))
      days[iso] = { done, goal: Math.max(done.length ? 1 : 0, d.goal), ...(d.over && { over: true }), ...(Object.keys(counts).length && { counts }) }
    }
    const known = (f) => FLOWER_IDS.includes(f?.id) && num(f.g)
    const plan = {
      start: p.start, days: p.days, level: p.level, grown0: p.grown0, total0: p.total0, left: p.left,
      missed0: isDay(p.missed0) ? p.missed0 : '', strictFrom: p.level === 'hard' ? (isDay(p.strictFrom) ? p.strictFrom : today) : null,
      told: isDay(p.told) ? p.told : '', next: FLOWER_IDS.includes(p.next) ? p.next : null,
    }
    const got = (Array.isArray(s.got) ? s.got : []).filter((f) => known(f) && isDay(f.on)).map((f) => ({ id: f.id, on: f.on, g: f.g, plant: text(f.plant, 24), seen: Boolean(f.seen) }))
    const shelf = (Array.isArray(s.shelf) ? s.shelf : []).filter((x) => isDay(x?.from) && isDay(x?.to) && num(x.days))
      .map((x) => ({ from: x.from, to: x.to, days: x.days, level: LEVELS[x.level] ? x.level : 'soft', flowers: (Array.isArray(x.flowers) ? x.flowers : []).filter(known).map(({ id, g }) => ({ id, g })) }))
    const pauses = (Array.isArray(s.pauses) ? s.pauses : []).filter((p) => isDay(p?.from) && isDay(p.to) && p.from < p.to).map(({ from, to }) => ({ from, to }))
    return { v: VERSION, id: text(s.id, 24), plan, habits, days, got, seen: num(s.seen) ? s.seen : 0, shelf, pauses }
  } catch { return null }
}

/** True when a miss on hard has ended a streak that the person hasn't been told about. */
export function lostStreak(s) {
  const miss = lastMiss(s)
  return miss > s.plan.told && Object.keys(s.days).some((iso) => iso >= s.plan.start && iso > s.plan.told && iso <= miss && dayGrowth(s, iso) > 0)
}
export const tellMiss = (s) => ({ ...s, plan: { ...s.plan, told: lastMiss(s) } })
