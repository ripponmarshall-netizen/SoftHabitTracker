// Puts two copies of the same plant together. `base` is the copy both sides last agreed on,
// so anything that differs from it was changed on that side, and both sides' changes are kept.

/** The same text for the same content, whatever order the keys came in. */
export const stable = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x))
export const same = (a, b) => stable(a) === stable(b)

/** One side's change if only one side changed it, or `both` when both did. */
const pick = (mine, theirs, base, both) => (same(mine, theirs) || same(theirs, base) ? mine : same(mine, base) ? theirs : both())
/** Every key found on any side, each settled by `pick`. */
const pickEach = (m, t, b, both) => Object.fromEntries([...new Set([...Object.keys(t), ...Object.keys(m)])]
  .map((k) => [k, pick(m[k], t[k], b[k], () => both(m[k], t[k], b[k]))]).filter(([, v]) => v !== undefined))
const byKey = (list, key) => Object.fromEntries(list.map((x) => [key(x), x]))

/** The higher count if both sides changed it. Adding them up would count a glass twice when a
 *  save went through but its answer never came back. */
const mergeCounts = (m = {}, t = {}, b = {}) => Object.fromEntries(Object.entries(pickEach(m, t, b, (x = 0, y = 0) => Math.max(x, y))).filter(([, n]) => n > 0))

/** A tick made on either side stays, and one taken off on either side goes. */
const mergeDay = (m, t, b) => {
  const [md, td, bd] = [m, t, b].map((d) => d?.done || [])
  const done = [...new Set([...td, ...md])].filter((id) => !bd.includes(id) || (md.includes(id) && td.includes(id)))
  const goals = [m, t].map((d) => d?.goal).filter(Boolean)
  const over = m?.over || t?.over
  const counts = mergeCounts(m?.counts, t?.counts, b?.counts)
  const some = Object.keys(counts).length > 0
  if (!done.length && !over && !some) return undefined
  return { done, goal: goals.length ? Math.min(...goals) : 0, ...(over && { over: true }), ...(some && { counts }) }
}

const number = (id) => Number(id.slice(1)) || 0
/** Two habits added at once on two phones can share an id. Mine moves to a new one. */
function ownIds(mine, theirs, base) {
  const known = new Set(base.habits.map((h) => h.id))
  const taken = byKey(theirs.habits, (h) => h.id)
  let top = Math.max(0, ...[...mine.habits, ...theirs.habits].map((h) => number(h.id)))
  const moved = {}
  mine.habits.forEach((h) => { if (!known.has(h.id) && taken[h.id] && !same(h, taken[h.id])) moved[h.id] = `h${++top}` })
  if (!Object.keys(moved).length) return mine
  return {
    ...mine,
    habits: mine.habits.map((h) => (moved[h.id] ? { ...h, id: moved[h.id] } : h)),
    days: Object.fromEntries(Object.entries(mine.days).map(([iso, d]) => [iso, { ...d, done: d.done.map((id) => moved[id] || id), ...(d.counts && { counts: Object.fromEntries(Object.entries(d.counts).map(([id, n]) => [moved[id] || id, n])) }) }])),
  }
}

const flowerKey = (f) => `${f.plant}|${f.on}|${f.id}`
function mergeFlowers(mine, theirs, base) {
  const [m, t, b] = [mine, theirs, base].map((s) => byKey(s.got, flowerKey))
  // Two phones can each open a flower for the same week. Both are kept, but only one is on the plant.
  const theirNew = Object.keys(t).filter((k) => !b[k]).map((k) => t[k].plant)
  const all = pickEach(m, t, b, (x, y) => (x && y ? { ...x, seen: x.seen || y.seen } : undefined))
  return Object.entries(all).map(([k, f]) => {
    if (b[k] || t[k]) return f
    const i = theirNew.indexOf(f.plant)
    if (i < 0) return f
    theirNew.splice(i, 1)
    return { ...f, plant: `${f.plant}/extra` }
  }).sort((x, y) => (x.on === y.on ? 0 : x.on < y.on ? -1 : 1))
}

/** If both sides changed the same pause, the longer one stays, so that no day turns into a miss. */
const mergePauses = (...sides) => Object.values(pickEach(...sides.map((list) => byKey(list, (p) => p.from)), (x, y) => (x && y ? (x.to > y.to ? x : y) : x || y)))
  .sort((x, y) => (x.from < y.from ? -1 : 1))

export function merge(mine, theirs, base) {
  if (same(mine, theirs) || same(theirs, base)) return mine
  if (same(mine, base)) return theirs
  // One side started over from nothing. The new plant wins.
  if (mine.id !== theirs.id) return mine.id === base.id ? theirs : mine
  const m = ownIds(mine, theirs, base)
  const habits = pickEach(byKey(m.habits, (h) => h.id), byKey(theirs.habits, (h) => h.id), byKey(base.habits, (h) => h.id), (x, y) => x || y)
  const shelf = pickEach(...[m, theirs, base].map((s) => byKey(s.shelf, (p) => `${p.from}|${p.to}`)), (x, y) => x || y)
  return {
    ...theirs,
    plan: pick(m.plan, theirs.plan, base.plan, () => (theirs.plan.start > m.plan.start ? theirs.plan : m.plan)),
    habits: Object.values(habits).sort((x, y) => number(x.id) - number(y.id)),
    days: pickEach(m.days, theirs.days, base.days, mergeDay),
    pauses: mergePauses(m.pauses, theirs.pauses, base.pauses),
    got: mergeFlowers(m, theirs, base),
    shelf: Object.values(shelf).sort((x, y) => (x.to < y.to ? -1 : 1)),
    seen: m.seen === base.seen ? theirs.seen : m.seen,
  }
}

/** Nothing in it that anyone would miss. */
export const isBare = (s) => !s.got.length && !s.shelf.length && !Object.values(s.days).some((d) => d.done.length || d.counts)

/** Keeps one of two plants that were never the same one. The other's flowers and shelf come along. */
export const adopt = (kept, other) => ({
  ...kept,
  got: [...other.got.map((f) => ({ ...f, plant: `${f.plant.slice(0, 10)}/other`, seen: true })), ...kept.got],
  shelf: [...other.shelf, ...kept.shelf],
})
