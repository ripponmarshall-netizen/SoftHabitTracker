import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/store.js'
import { FLOWERS, FLOWER_IDS } from '../src/flowers.js'
import { markup, parts, stageAt, STAGES } from '../src/plant.js'
import { pour, TIMES } from '../src/pour.js'
import { change, heightAt, motion, resting } from '../src/water.js'

const D0 = '2026-12-28' // a Monday
const at = (i) => S.addDays(D0, i)
const habit = (name, days = S.EVERY_DAY) => ({ name, icon: 'book', colour: 'sage', when: 'any', days })
const fresh = (days = 30, level = 'soft', n = 4) => S.start({ days, level, habits: Array.from({ length: n }, (_, i) => habit(`Habit ${i + 1}`)) }, D0)
const pick = () => 0
/** Opens the app on day `i` and ticks `k` habits, on that day or an earlier one. */
const on = (s, i, k, day = i) => {
  s = S.bloom(S.closeDays(s, at(i)), at(i), pick)
  for (let j = 1; j <= k; j++) s = S.setTick(s, at(day), `h${j}`, true, at(i), pick)
  return s
}
const run = (s, from, to, k) => { for (let i = from; i < to; i++) s = on(s, i, k); return s }
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)

test('days are local calendar days', () => {
  assert.equal(S.isoDay(new Date(2026, 11, 28, 23, 59)), D0)
  assert.equal(S.addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(S.daysBetween(D0, '2027-01-04'), 7)
  assert.equal(S.daysText([1, 2, 3, 4, 5]), 'Weekdays')
  assert.equal(S.daysText([0, 3]), 'Wed, Sun')
})

test('soft, medium and hard ask for different shares of the list', () => {
  assert.deepEqual(['soft', 'medium', 'hard'].map((l) => S.goalOn(fresh(30, l, 4), D0)), [2, 3, 4])
  assert.deepEqual(['soft', 'medium', 'hard'].map((l) => S.goalOn(fresh(30, l, 1), D0)), [1, 1, 1])
  near(S.grownDays(on(fresh(30, 'soft'), 0, 1)), 0.5)
  near(S.grownDays(on(fresh(30, 'hard'), 0, 1)), 0.25)
  near(S.grownDays(on(fresh(30, 'soft'), 0, 4)), 1)
})

test('30 and 75 day plants both end fully grown, and not before', () => {
  for (const level of ['soft', 'hard']) {
    for (const days of [30, 75]) {
      let s = fresh(days, level, 3)
      for (let i = 0; i < days; i++) {
        const before = S.growth(s)
        assert.ok(before < 1)
        s = on(s, i, 3)
        assert.ok(S.growth(s) > before)
      }
      assert.equal(S.growth(s), 1)
      assert.equal(S.daysToGo(s), 0)
      assert.equal(S.onPlant(s).length, Math.floor(days / 7))
      assert.equal(S.daysToFlower(s), null)
    }
  }
})

// ---------------------------------------------------------------- misses

test('soft and medium: a missed day only makes the streak wait', () => {
  for (const level of ['soft', 'medium']) {
    let s = run(fresh(30, level), 0, 8, 4)
    const was = S.streak(s)
    s = on(s, 20, 0)
    assert.equal(S.streak(s).days, was.days)
    assert.equal(S.onPlant(s).length, 1)
    assert.equal(S.lostStreak(s), false)
    near(S.grownDays(on(s, 20, 4)), 9)
  }
})

test('hard: a missed day starts the streak and the plant again, and flowers stay collected', () => {
  let s = run(fresh(30, 'hard'), 0, 8, 4)
  assert.equal(S.wholeDays(s), 8)
  s = on(s, 8, 0)
  assert.equal(S.wholeDays(s), 8, 'today is not a miss until it is over')
  s = on(s, 9, 0)
  assert.equal(S.growth(s), 0)
  assert.equal(S.onPlant(s).length, 0)
  assert.equal(S.collected(s).size, 1)
  assert.equal(S.lostStreak(s), true)
  assert.equal(S.lostStreak(S.tellMiss(s)), false)
  s = run(s, 9, 16, 4)
  assert.equal(S.wholeDays(s), 7)
  assert.equal(S.onPlant(s).length, 1)
  assert.equal(S.collected(s).size, 2)
})

test('hard: a partly done day is a miss too', () => {
  const s = on(on(run(fresh(30, 'hard'), 0, 3, 4), 3, 3), 4, 0)
  assert.equal(S.grownDays(s), 0)
})

test('hard: ticking the missed day late brings the streak and its flowers back', () => {
  let s = run(fresh(30, 'hard'), 0, 8, 4)
  s = on(s, 9, 0)
  assert.equal(S.wholeDays(s), 0)
  s = on(s, 9, 4, 8)
  assert.equal(S.wholeDays(s), 9)
  assert.equal(S.onPlant(s).length, 1)
  assert.equal(S.collected(s).size, 1)
  // and with a new streak already going
  let t = run(on(run(fresh(75, 'hard'), 0, 8, 4), 9, 0), 9, 17, 4)
  assert.equal(S.collected(t).size, 2)
  t = on(t, 17, 4, 8)
  assert.equal(S.wholeDays(t), 17)
  assert.equal(S.onPlant(t).length, 2)
  assert.equal(S.collected(t).size, 2)
})

test('hard: a day with nothing on the list is never a miss, even after habits change', () => {
  let s = S.start({ days: 30, level: 'hard', habits: [habit('Work', [1, 2, 3, 4, 5])] }, D0)
  s = run(s, 0, 5, 1) // Monday to Friday
  s = on(s, 7, 0) // the next Monday
  assert.equal(S.wholeDays(s), 5)
  s = S.editHabit(s, 'h1', { days: S.EVERY_DAY }, at(7))
  assert.equal(S.wholeDays(on(s, 7, 1)), 6, 'the empty weekend stays empty')
})

test('hard: dropping what is left of the list finishes the day', () => {
  let s = on(fresh(30, 'hard', 3), 0, 2)
  s = S.removeHabit(s, 'h3', D0)
  assert.equal(S.wholeDays(s), 1)
  assert.equal(S.wholeDays(on(s, 1, 0)), 1)
})

test('switching to hard only counts misses from then on, and leaving it keeps the streak', () => {
  let s = run(fresh(30, 'soft'), 0, 3, 4)
  s = run(on(s, 5, 0), 5, 6, 4)
  assert.equal(S.wholeDays(s), 4)
  s = S.setLevel(s, 'hard', at(6))
  assert.equal(S.wholeDays(on(s, 6, 0)), 4)
  s = on(s, 8, 0)
  assert.equal(S.wholeDays(s), 0)
  s = run(s, 8, 16, 4)
  assert.equal(S.wholeDays(s), 8)
  const flowers = S.onPlant(s).length
  s = S.setLevel(s, 'soft', at(15))
  assert.equal(S.wholeDays(s), 8, 'days from before the miss do not come back')
  assert.equal(S.onPlant(s).length, flowers)
  s = on(s, 25, 0)
  assert.equal(S.wholeDays(s), 8)
  s = run(s, 25, 47, 4)
  assert.equal(S.growth(s), 1)
})

// ---------------------------------------------------------------- flowers

test('there are thirty different flowers, each drawn cleanly', () => {
  assert.equal(FLOWERS.length, 30)
  assert.equal(new Set(FLOWER_IDS).size, 30)
  for (const f of FLOWERS) {
    const svg = markup(f.draw())
    assert.ok(svg.length > 200, f.name)
    assert.ok(!/NaN|undefined|Infinity/.test(svg), f.name)
    assert.ok(f.line.endsWith('.'), f.name)
  }
})

test('a flower opens every seven full days, and none repeats until all are found', () => {
  let s = fresh(75, 'soft')
  s = run(s, 0, 6, 4)
  assert.equal(S.got?.length ?? s.got.length, 0)
  assert.equal(S.daysToFlower(s), 1)
  assert.ok(S.budNow(s) > 0)
  s = on(s, 6, 4)
  assert.equal(s.got.length, 1)
  assert.equal(S.daysToFlower(s), 7)
  let day = 7
  for (let plant = 0; plant < 4; plant++) {
    while (S.growth(s) < 1) { for (let i = 0; i < 1; i++) s = S.setTick(S.closeDays(s, at(day)), at(day), 'h1', true, at(day)); s = on(s, day, 4); day++ }
    s = S.nextPlant(s, { days: 75, level: 'soft' }, at(day - 1))
    assert.equal(S.growth(s), 0)
    assert.equal(S.onPlant(s).length, 0)
  }
  assert.equal(s.shelf.length, 4)
  assert.equal(s.shelf[0].flowers.length, 10)
  assert.equal(s.got.length, 40)
  assert.equal(new Set(s.got.slice(0, 30).map((f) => f.id)).size, 30)
})

test('undoing the tick that opened a flower takes it back, and the same one returns', () => {
  let s = run(fresh(), 0, 6, 4)
  s = S.setTick(on(s, 6, 1), at(6), 'h2', true, at(6), () => 0.5)
  const id = s.got[0].id
  s = S.setTick(s, at(6), 'h2', false, at(6), () => 0.9)
  assert.equal(s.got.length, 0)
  s = S.setTick(s, at(6), 'h2', true, at(6), () => 0.1)
  assert.equal(s.got[0].id, id)
})

// ---------------------------------------------------------------- changes part-way

test('undo takes off exactly what the tick gave', () => {
  const s = on(fresh(), 0, 1)
  assert.deepEqual(S.setTick(s, D0, 'h1', false, D0).days, {})
  assert.equal(S.setTick(s, at(1), 'h1', true, D0), s, 'no ticking ahead')
})

test('changing habits, level or length never shrinks the plant', () => {
  let s = fresh(30, 'soft', 4)
  for (let i = 0; i < 10; i++) s = on(s, i, i % 2 ? 4 : 1)
  const today = at(9)
  const g = S.growth(s)
  const same = (t) => near(S.growth(t), g)
  same(S.addHabit(S.addHabit(s, habit('New'), today), habit('Newer'), today))
  same(S.removeHabit(s, 'h1', today))
  same(S.setLevel(s, 'hard', today))
  same(S.editHabit(s, 'h2', { days: [1] }, today))
  for (const days of [30, 45, 75]) {
    let t = S.setDays(s, days)
    same(t)
    const togo = S.daysToGo(t)
    assert.equal(togo, Math.ceil(days - S.grownDays(s)))
    t = run(t, 10, 10 + togo, 4)
    assert.equal(S.growth(t), 1)
  }
})

test('a new length holds on hard, before and after a miss', () => {
  let s = S.setDays(run(on(run(fresh(30, 'hard'), 0, 3, 4), 4, 0), 4, 10, 4), 60)
  near(S.growth(s), 6 / 30)
  assert.equal(S.wholeDays(s), 6)
  s = on(run(s, 10, 12, 4), 13, 0)
  assert.equal(S.growth(s), 0)
  assert.equal(S.daysToGo(s), 60)
  near(S.growth(on(s, 13, 4)), 1 / 60)
})

test('a removed habit leaves the list but keeps what it gave', () => {
  const s = S.removeHabit(on(fresh(), 0, 2), 'h1', D0)
  assert.equal(S.habitsFor(s, D0).length, 3)
  assert.equal(S.dayGrowth(s, D0), 1)
  assert.equal(S.addHabit(s, habit('Next'), D0).habits.at(-1).id, 'h5')
})

test('numbers do not count today against anyone', () => {
  const s = on(on(fresh(30, 'soft', 2), 0, 2), 1, 0)
  const n = S.numbers(s, at(1))
  assert.deepEqual(n.habits.map((h) => [h.done, h.of]), [[1, 1], [1, 1]])
  assert.equal(n.ticks, 2)
  assert.equal(n.week[0].share, 1)
  assert.equal(n.week[1].share, null)
})

// ---------------------------------------------------------------- saved data

test('a backup comes back the same, and anything else is refused', () => {
  const s = run(on(run(fresh(45, 'hard'), 0, 9, 4), 11, 0), 11, 13, 4)
  assert.deepEqual(S.fromBackup(S.toBackup(s), at(12)), s)
  for (const bad of ['', 'hello', '{}', '{"state":{}}', '{"state":{"plan":{"start":"x"}}}']) assert.equal(S.fromBackup(bad), null)
})

const V1 = (level) => ({
  v: 1,
  plan: { start: D0, days: 30, level, bloom: 'coral', grown0: 0, total0: 0, left: 30 },
  habits: [1, 2].map((i) => ({ id: `h${i}`, ...habit(`Habit ${i}`), from: D0, to: null })),
  days: { [D0]: { done: ['h1', 'h2'], goal: 2 }, [at(3)]: { done: ['h1'], goal: 2 } },
  seen: 0.03,
  shelf: [{ bloom: 'blue', from: '2026-10-01', to: '2026-11-01', days: 30, level: 'soft' }],
})
test('what the first version saved keeps its habits, ticks, growth and shelf', () => {
  for (const level of ['soft', 'medium', 'hard']) {
    const s = S.closeDays(S.clean(V1(level), at(5)), at(5))
    near(S.grownDays(s), 1.5)
    assert.equal(s.habits.length, 2)
    assert.equal(s.shelf.length, 1)
    assert.deepEqual(s.days[at(3)].done, ['h1'])
  }
})
test('a plant already on hard only counts misses from the day of the update', () => {
  let s = S.closeDays(S.clean(V1('hard'), at(5)), at(5))
  assert.equal(S.lostStreak(s), false)
  s = S.closeDays(S.clean(JSON.parse(JSON.stringify(s)), at(6)), at(6)) // opened again a day later, nothing ticked
  assert.equal(S.grownDays(s), 0)
  assert.equal(S.lostStreak(s), true)
})

// ---------------------------------------------------------------- drawing

test('the plant is the same set of shapes at every size', () => {
  const flowers = [{ id: 'rose', g: 0.23 }, { id: 'tulip', g: 0.47, open: 0.5 }]
  const keys = (list) => list.flatMap(([k, , a, kids]) => [k, ...(kids && !a.still ? keys(kids) : [])])
  const first = keys(parts(0, { flowers }))
  assert.equal(new Set(first).size, first.length)
  for (let g = 0; g <= 1.0001; g += 0.01) assert.deepEqual(keys(parts(g, { flowers })), first)
  assert.ok(!/NaN|undefined|Infinity/.test([0, 0.31, 0.77, 1].map((g) => markup(parts(g, { flowers, bud: g }))).join('')))
  assert.equal(stageAt(0), 0)
  assert.equal(stageAt(1), STAGES.length - 1)
})

test('watering draws the same shapes from start to end', () => {
  for (const small of [true, false]) {
    const keys = (ms) => pour(ms, { small, food: true }).map(([k]) => k)
    const first = keys(0)
    for (let ms = 0; ms <= TIMES[small ? 'small' : 'big'].end; ms += 50) {
      assert.deepEqual(keys(ms), first)
      assert.ok(!/NaN|undefined/.test(markup(pour(ms, { small, food: true }))))
    }
  }
})

test('the water rises to its new level, and quick taps join one pour', () => {
  const near2 = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`)
  let s = change(resting(0), 0.25, 1000, true)
  assert.equal(motion(1100, s, 0).level, 0, 'it waits for the pour to land')
  s = change(s, 0.5, 1300, true)
  s = change(s, 0.75, 1600, true)
  assert.equal(s.pour.start, 1000)
  let last = s.from
  for (let ms = 1600; ms < 9000; ms += 16) {
    const at = motion(ms, s, ms / 1000)
    assert.ok(Object.values(at).flat().every(Number.isFinite))
    assert.ok(Math.abs(at.level - last) < 0.05, 'no jumps')
    last = at.level
  }
  near2(motion(9000, s, 9).level, 0.75)
  assert.deepEqual(motion(1600 + 760 + 380, s, 9).stream, [0, 0], 'it stops soon after the last tap')
  assert.equal(change(s, 0.5, 9000).pour, null, 'an undo pours nothing')
  assert.ok(heightAt(0) > 0 && heightAt(1) < 1)
})

test('switching to hard after ticking today does not turn today into a miss, but tomorrow counts', () => {
  const day = '2026-06-01'
  const next = S.addDays(day, 1)
  let s = S.start({ days: 30, level: 'soft', habits: ['a', 'b', 'c', 'd'].map((name) => ({ name, icon: 'leaf', colour: 'sage', when: 'any', days: S.EVERY_DAY })) }, day)
  s = S.setTick(S.setTick(s, day, 'h1', true, day), day, 'h2', true, day)
  assert.equal(S.wholeDays(s), 1)
  s = S.setLevel(s, 'hard', day)
  s = S.closeDays(s, next)
  assert.equal(S.wholeDays(s), 1)
  assert.equal(S.goalOn(s, next), 4)
  s = S.closeDays(S.setTick(s, next, 'h1', true, next), S.addDays(next, 1))
  assert.equal(S.wholeDays(s), 0)
})

// ---------------------------------------------------------------- times a day

const water = (times, more = {}) => ({ ...habit('Drink water'), icon: 'drop', times, ...more })
const drink = (s, i, n, day = i) => S.setCount(S.closeDays(s, at(i)), at(day), 'h1', n, at(i), pick)

test('a habit with times a day ticks on its last one, and not before', () => {
  let s = S.start({ days: 30, level: 'hard', habits: [water(4)] }, D0)
  for (let n = 1; n <= 3; n++) {
    s = drink(s, 0, n)
    assert.equal(S.countOn(s, D0, s.habits[0]), n)
    assert.equal(S.grownDays(s), 0)
  }
  s = drink(s, 0, 4)
  assert.equal(S.countOn(s, D0, s.habits[0]), 4)
  assert.equal(S.wholeDays(s), 1)
  s = drink(s, 0, 9)
  assert.equal(S.countOn(s, D0, s.habits[0]), 4)
  s = drink(s, 0, 3)
  assert.equal(S.wholeDays(s), 0)
  assert.equal(S.countOn(s, D0, s.habits[0]), 3)
  assert.deepEqual(drink(s, 0, 0).days, {})
})

test('hard: a count that falls short is a miss, and finishing it late brings the streak back', () => {
  let s = S.start({ days: 30, level: 'hard', habits: [water(4)] }, D0)
  s = drink(drink(s, 0, 4), 1, 3)
  s = S.closeDays(s, at(2))
  assert.equal(S.wholeDays(s), 0)
  assert.equal(S.countOn(s, at(1), s.habits[0]), 3, 'what was counted is still there')
  assert.equal(S.wholeDays(drink(s, 2, 4, 1)), 2)
})

test('changing the times a day moves today with it and leaves past days alone', () => {
  let s = S.start({ days: 30, level: 'soft', habits: [water(4), habit('b')] }, D0)
  s = drink(drink(s, 0, 4), 1, 2)
  const more = S.editHabit(s, 'h1', { times: 8 }, at(1))
  assert.equal(S.wholeDays(more), 1)
  assert.equal(S.countOn(more, at(1), more.habits[0]), 2)
  const fewer = S.editHabit(s, 'h1', { times: 2 }, at(1))
  assert.equal(S.wholeDays(fewer), 2)
  assert.equal(S.editHabit(s, 'h1', { times: 99 }, at(1)).habits[0].times, S.MAX_TIMES)
})

test('one glass already ticked today becomes one of six when more are asked for', () => {
  let s = S.start({ days: 30, level: 'hard', habits: [water(1)] }, D0)
  s = drink(drink(s, 0, 1), 1, 1)
  s = S.editHabit(s, 'h1', { times: 6 }, at(1))
  assert.equal(S.countOn(s, at(1), s.habits[0]), 1)
  assert.equal(S.countOn(s, D0, s.habits[0]), 6, 'yesterday stays done')
  assert.equal(S.wholeDays(s), 1)
  assert.equal(S.wholeDays(drink(s, 1, 6)), 2)
})

test('a day that is only half counted does not fix its goal', () => {
  let s = S.start({ days: 30, level: 'hard', habits: [water(4), habit('b')] }, D0)
  s = S.addHabit(drink(s, 0, 2), habit('c'), D0)
  s = S.closeDays(S.setTick(drink(s, 0, 4), D0, 'h2', true, D0), at(1))
  assert.equal(s.days[D0].goal, 3)
  assert.equal(S.lastMiss(s), D0)
})

// ---------------------------------------------------------------- pausing

test('hard: a planned pause keeps the streak, the plant and its flowers', () => {
  let s = run(fresh(30, 'hard'), 0, 8, 4)
  s = S.planPause(s, at(9), 3, at(8))
  s = on(s, 8, 4)
  s = on(s, 12, 0) // back after three days away
  assert.equal(S.wholeDays(s), 9)
  assert.equal(S.onPlant(s).length, 1)
  assert.equal(S.lostStreak(s), false)
  assert.equal(S.goalOn(s, at(10)), 0)
  assert.equal(S.habitsFor(s, at(11)).length, 0)
  assert.equal(S.habitsFor(s, at(12)).length, 4, 'the day back is on the list')
  s = on(s, 13, 0)
  assert.equal(S.wholeDays(s), 0, 'and it counts')
})

test('hard: pausing a day that was already begun does not make it a miss', () => {
  let s = on(run(fresh(30, 'hard'), 0, 3, 4), 3, 2)
  s = on(S.planPause(s, at(3), 2, at(3)), 5, 0)
  near(S.grownDays(s), 3.5)
})

test('coming back early puts today on the list, and the days away stay safe', () => {
  let s = S.planPause(run(fresh(30, 'hard'), 0, 3, 4), at(3), 10, at(3))
  s = S.endPause(S.closeDays(s, at(5)), at(5))
  assert.deepEqual(s.pauses, [{ from: at(3), to: at(5) }])
  assert.equal(S.habitsFor(s, at(5)).length, 4)
  assert.equal(S.wholeDays(on(s, 5, 4)), 4)
  assert.equal(S.wholeDays(on(s, 6, 0)), 0)
  assert.deepEqual(S.endPause(S.planPause(fresh(), at(4), 2, D0), D0).pauses, [])
})

test('a pause cannot reach back over a miss, and changing one never leaves a gap', () => {
  let s = on(run(fresh(30, 'hard'), 0, 3, 4), 4, 0) // day 3 was missed
  s = S.planPause(s, at(2), 3, at(4))
  assert.deepEqual(s.pauses, [{ from: at(4), to: at(7) }])
  assert.equal(S.wholeDays(s), 0)
  s = S.planPause(s, at(5), 4, at(5)) // longer, from the second day of it
  assert.deepEqual(s.pauses, [{ from: at(4), to: at(9) }])
  assert.equal(S.planPause(s, at(5), 999, at(5)).pauses[0].to, at(5 + S.MAX_PAUSE))
})

test('a paused day counts against no habit', () => {
  const s = S.closeDays(S.planPause(run(fresh(30, 'soft', 1), 0, 2, 1), at(2), 2, at(2)), at(4))
  const n = S.numbers(s, at(4))
  assert.deepEqual([n.habits[0].done, n.habits[0].of], [2, 2])
  assert.deepEqual(n.list.map((d) => d.paused), [false, false, true, true, false])
})

test('counts and pauses come back from a backup, and version two is read as it was', () => {
  let s = S.start({ days: 45, level: 'hard', habits: [water(6), habit('b')] }, D0)
  s = S.planPause(drink(s, 0, 4), at(2), 3, D0)
  assert.deepEqual(S.fromBackup(S.toBackup(s), D0), s)
  const two = run(fresh(45, 'hard'), 0, 9, 4)
  const saved = JSON.parse(JSON.stringify({ ...two, v: 2, pauses: undefined, habits: two.habits.map(({ times, ...h }) => h) }))
  assert.deepEqual(S.clean(saved, at(8)), two)
})

test('the stem starts under the heap of soil at every size', () => {
  for (const g of [0, 0.02, 0.1, 0.5, 1]) {
    const stem = parts(g).find((p) => p[0] === 'plant')[3].find((p) => p[0] === 'stem')
    const ys = stem[2].d.match(/-?[\d.]+ -?[\d.]+/g).map((p) => Number(p.split(' ')[1]))
    assert.ok(Math.max(...ys) <= -5, `at ${g} it reaches ${Math.max(...ys)}`)
  }
})
