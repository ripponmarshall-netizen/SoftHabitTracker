// The whole state and every change to it, as pure functions: state in, new state
// out. Nothing here touches the screen or the phone's storage.
//
// Days are the phone's own calendar days, written '2026-12-28'. Never UTC: at
// 8 pm in Jamaica the UTC date is already tomorrow.
//
// Growth, in one place:
//   - A day has a goal: how many ticks make a full day of growth. Soft is half
//     of the day's list, medium three quarters, hard all of it.
//   - The day is worth ticks / goal, up to 1. A missed day is worth 0.
//   - The plant is fully grown after as many full days as the person chose.
// So a missed day only means the plant waits. Nothing is ever taken off.

export const MIN_DAYS = 30
export const MAX_DAYS = 75
export const LEVELS = {
  soft: { name: 'Soft', share: 0.5, line: 'Half of your list makes a full day of growth.' },
  medium: { name: 'Medium', share: 0.75, line: 'Three quarters of your list makes a full day of growth.' },
  hard: { name: 'Hard', share: 1, line: 'Your whole list makes a full day of growth.' },
}
export const TIMES = [['morning', 'Morning'], ['any', 'Anytime'], ['evening', 'Evening']]
export const COLOURS = ['coral', 'sage', 'blue', 'plum', 'butter']
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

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

/** plan: grown0, total0 and left say how the rest of the growth is spread; see `growth`. */
export function start({ days, level, bloom, habits }, today) {
  return {
    v: 1,
    plan: { start: today, days, level, bloom, grown0: 0, total0: 0, left: days },
    habits: habits.map((h, i) => makeHabit(h, `h${i + 1}`, today)),
    days: {},
    seen: 0,
    shelf: [],
  }
}
const makeHabit = (h, id, today) => ({ id, name: h.name.trim(), icon: h.icon, colour: h.colour, when: h.when, days: h.days, from: today, to: null })

/** The habits on the list for one day. */
export const habitsFor = (s, iso) => {
  const wd = parseDay(iso).getDay()
  return s.habits.filter((h) => h.from <= iso && (!h.to || iso < h.to) && h.days.includes(wd))
}
export const doneOn = (s, iso) => s.days[iso]?.done || []
const goalFor = (count, level) => (count ? Math.max(1, Math.ceil(count * LEVELS[level].share - 1e-9)) : 0)

/** How many ticks make a full day. Once a day has a tick its goal can only get easier. */
export function goalOn(s, iso) {
  const now = goalFor(habitsFor(s, iso).length, s.plan.level)
  const kept = s.days[iso]?.goal
  return kept ? Math.min(kept, now || kept) : now
}
/** What a day is worth to the plant, 0 to 1. */
export const dayGrowth = (s, iso) => {
  const d = s.days[iso]
  return d ? Math.min(1, d.done.length / d.goal) : 0
}

/** All growth earned for this plant, in full days. */
export const totalGrowth = (s) => Object.keys(s.days).reduce((sum, iso) => (iso >= s.plan.start ? sum + dayGrowth(s, iso) : sum), 0)
/** How grown the plant is, 0 to 1. */
export function growth(s, total = totalGrowth(s)) {
  const { grown0, total0, left } = s.plan
  const g = grown0 + ((total - total0) * (1 - grown0)) / left
  return g > 1 - 1e-6 ? 1 : Math.max(0, g)
}
/** Full days already grown, out of plan.days. */
export const grownDays = (s) => Math.min(s.plan.days, Math.max(0, s.plan.days - s.plan.left + totalGrowth(s) - s.plan.total0))
export const daysToGo = (s) => Math.max(0, Math.ceil(s.plan.days - grownDays(s) - 1e-6))

export function setTick(s, iso, id, on, today = isoDay()) {
  if (iso > today) return s
  const was = s.days[iso] || { done: [], goal: 0 }
  if (was.done.includes(id) === on) return s
  const done = on ? [...was.done, id] : was.done.filter((x) => x !== id)
  const days = { ...s.days }
  const now = goalFor(habitsFor(s, iso).length, s.plan.level)
  if (done.length) days[iso] = { done, goal: was.goal ? Math.min(was.goal, now || was.goal) : Math.max(1, now) }
  else delete days[iso]
  return { ...s, days }
}

// ---------------------------------------------------------------- changing things

export const addHabit = (s, h, today) => {
  const id = `h${1 + Math.max(0, ...s.habits.map((x) => Number(x.id.slice(1)) || 0))}`
  return { ...s, habits: [...s.habits, makeHabit(h, id, today)] }
}
export const editHabit = (s, id, change) => ({ ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, ...change, name: (change.name ?? h.name).trim() } : h)) })
/** Off the list from today. What it already gave the plant stays. */
export const removeHabit = (s, id, today) => ({ ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, to: today } : h)) })

/** The level counts from the next day that has no ticks yet, so no day already grown changes. */
export const setLevel = (s, level) => ({ ...s, plan: { ...s.plan, level } })

/** The shortest period that still leaves the plant something to grow. */
export const minDays = (s) => Math.max(MIN_DAYS, 5 * Math.ceil((Math.floor(grownDays(s)) + 1) / 5))
/** A longer or shorter period. The plant keeps its size; only the rest of the way changes. */
export function setDays(s, days) {
  const total = totalGrowth(s)
  const left = days - grownDays(s)
  if (left <= 0 || growth(s) >= 1) return s
  return { ...s, plan: { ...s.plan, days, grown0: growth(s, total), total0: total, left } }
}

/** Puts a finished plant on the shelf and starts a seedling with the same habits. */
export function nextPlant(s, { days, level, bloom }, today) {
  return {
    ...s,
    shelf: [...s.shelf, { bloom: s.plan.bloom, from: s.plan.start, to: today, days: s.plan.days, level: s.plan.level }],
    plan: { start: today, days, level, bloom, grown0: 0, total0: dayGrowth(s, today), left: days },
    seen: 0,
  }
}

// ---------------------------------------------------------------- numbers for the second page

export function numbers(s, today) {
  const from = s.plan.start
  const list = []
  for (let iso = from; iso <= today; iso = addDays(iso, 1)) {
    const asked = habitsFor(s, iso)
    const done = doneOn(s, iso)
    list.push({ iso, asked: Math.max(asked.length, done.length), done: done.length, growth: dayGrowth(s, iso) })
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
  return {
    list, habits, week,
    full: list.filter((d) => d.growth >= 1 - 1e-9).length,
    part: list.filter((d) => d.growth > 0 && d.growth < 1 - 1e-9).length,
    ticks: list.reduce((a, d) => a + d.done, 0),
  }
}

// ---------------------------------------------------------------- backup

export const toBackup = (s) => JSON.stringify({ app: 'soft-habits', saved: isoDay(), state: s })

const isDay = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)
const num = (v) => typeof v === 'number' && Number.isFinite(v)
/** The state in a backup, or null if it isn't one of ours. Unknown fields are left out. */
export function fromBackup(text) {
  let s
  try { s = JSON.parse(text).state } catch { return null }
  return clean(s)
}
export function clean(s) {
  try {
    const p = s.plan
    if (!isDay(p.start) || !num(p.days) || p.days < 1 || p.days > 400 || !LEVELS[p.level] || !num(p.grown0) || !num(p.total0) || !num(p.left) || p.left <= 0) return null
    const habits = s.habits.map((h) => {
      if (typeof h.id !== 'string' || typeof h.name !== 'string' || !isDay(h.from) || !Array.isArray(h.days)) throw 0
      return {
        id: h.id, name: h.name.slice(0, 60), icon: String(h.icon), colour: COLOURS.includes(h.colour) ? h.colour : 'coral',
        when: TIMES.some(([k]) => k === h.when) ? h.when : 'any', days: h.days.filter((d) => d >= 0 && d <= 6), from: h.from, to: isDay(h.to) ? h.to : null,
      }
    })
    const days = {}
    for (const [iso, d] of Object.entries(s.days)) {
      if (isDay(iso) && Array.isArray(d.done) && num(d.goal)) days[iso] = { done: [...new Set(d.done.filter((x) => typeof x === 'string'))], goal: Math.max(1, d.goal) }
    }
    const shelf = (Array.isArray(s.shelf) ? s.shelf : []).filter((x) => isDay(x?.from) && isDay(x?.to) && num(x.days))
    return { v: 1, plan: { start: p.start, days: p.days, level: p.level, bloom: String(p.bloom), grown0: p.grown0, total0: p.total0, left: p.left }, habits, days, seen: num(s.seen) ? s.seen : 0, shelf }
  } catch { return null }
}
