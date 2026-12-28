import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/store.js'
import { parts, stageAt, STAGES, plantMarkup } from '../src/plant.js'

const D0 = '2026-12-28' // a Monday
const every = [0, 1, 2, 3, 4, 5, 6]
const habit = (name, days = every) => ({ name, icon: 'book', colour: 'sage', when: 'any', days })
const fresh = (days = 30, level = 'soft', n = 4) => S.start({ days, level, bloom: 'coral', habits: Array.from({ length: n }, (_, i) => habit(`Habit ${i + 1}`)) }, D0)
const tick = (s, iso, k) => { for (let i = 1; i <= k; i++) s = S.setTick(s, iso, `h${i}`, true, '2099-01-01'); return s }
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
  near(S.dayGrowth(tick(fresh(30, 'soft'), D0, 1), D0), 0.5)
  near(S.dayGrowth(tick(fresh(30, 'hard'), D0, 1), D0), 0.25)
  near(S.dayGrowth(tick(fresh(30, 'soft'), D0, 4), D0), 1)
})

test('30 and 75 day plants both end fully grown, and not before', () => {
  for (const days of [30, 75]) {
    let s = fresh(days, 'hard', 3)
    for (let i = 0; i < days; i++) {
      assert.ok(S.growth(s) < 1)
      const before = S.growth(s)
      s = tick(s, S.addDays(D0, i), 3)
      assert.ok(S.growth(s) > before)
    }
    assert.equal(S.growth(s), 1)
    assert.equal(S.daysToGo(s), 0)
  }
})

test('a missed day changes nothing', () => {
  let s = tick(fresh(30, 'hard'), D0, 4)
  const g = S.growth(s)
  assert.equal(S.numbers(s, S.addDays(D0, 20)).full, 1)
  assert.equal(S.growth(s), g)
  s = tick(s, S.addDays(D0, 21), 4)
  near(S.growth(s), 2 * g)
})

test('undo takes off exactly what the tick gave', () => {
  const s = tick(fresh(), D0, 1)
  assert.deepEqual(S.setTick(s, D0, 'h1', false, D0).days, {})
  assert.equal(S.setTick(s, S.addDays(D0, 1), 'h1', true, D0), s, 'no ticking ahead')
})

test('changing habits, level or length never shrinks the plant', () => {
  let s = fresh(30, 'soft', 4)
  for (let i = 0; i < 10; i++) s = tick(s, S.addDays(D0, i), i % 2 ? 4 : 1)
  const today = S.addDays(D0, 9)
  const g = S.growth(s)
  const same = (t) => near(S.growth(t), g)
  same(S.addHabit(S.addHabit(s, habit('New'), today), habit('Newer'), today))
  same(S.removeHabit(s, 'h1', today))
  same(S.setLevel(s, 'hard'))
  same(S.editHabit(s, 'h2', { days: [1] }))
  for (const days of [30, 45, 75]) {
    let t = S.setDays(s, days)
    same(t)
    const togo = S.daysToGo(t)
    assert.equal(togo, Math.ceil(days - S.grownDays(s)))
    for (let i = 0; i < togo; i++) t = tick(t, S.addDays(today, i + 1), 4)
    assert.equal(S.growth(t), 1)
  }
  // Ticking on after adding habits still only adds
  const more = S.setTick(S.addHabit(S.addHabit(s, habit('New'), today), habit('Newer'), today), today, 'h5', true, today)
  assert.ok(S.growth(more) >= g)
})

test('a removed habit leaves the list but keeps what it gave', () => {
  const s = S.removeHabit(tick(fresh(), D0, 2), 'h1', D0)
  assert.equal(S.habitsFor(s, D0).length, 3)
  assert.equal(S.dayGrowth(s, D0), 1)
  assert.equal(S.addHabit(s, habit('Next'), D0).habits.at(-1).id, 'h5')
})

test('habits only show on their own days', () => {
  const s = S.addHabit(fresh(30, 'soft', 1), habit('Weekend', [0, 6]), D0)
  assert.equal(S.habitsFor(s, D0).length, 1)
  assert.equal(S.habitsFor(s, S.addDays(D0, 5)).length, 2)
})

test('the next plant starts as a seedling and keeps the last one', () => {
  let s = fresh(30, 'soft', 2)
  for (let i = 0; i < 30; i++) s = tick(s, S.addDays(D0, i), 2)
  const today = S.addDays(D0, 29)
  let t = S.nextPlant(s, { days: 45, level: 'medium', bloom: 'blue' }, today)
  assert.equal(S.growth(t), 0)
  assert.equal(t.shelf.length, 1)
  for (let i = 1; i <= 45; i++) t = tick(t, S.addDays(today, i), 2)
  assert.equal(S.growth(t), 1)
})

test('numbers do not count today against anyone', () => {
  const s = tick(fresh(30, 'soft', 2), D0, 2)
  const n = S.numbers(s, S.addDays(D0, 1))
  assert.deepEqual(n.habits.map((h) => [h.done, h.of]), [[1, 1], [1, 1]])
  assert.equal(n.ticks, 2)
  assert.equal(n.week[0].share, 1)
  assert.equal(n.week[1].share, null)
})

test('a backup comes back the same, and anything else is refused', () => {
  const s = tick(fresh(45, 'medium'), D0, 3)
  assert.deepEqual(S.fromBackup(S.toBackup(s)), s)
  for (const bad of ['', 'hello', '{}', '{"state":{}}', '{"state":{"plan":{"start":"x"}}}']) assert.equal(S.fromBackup(bad), null)
})

test('the plant is the same set of shapes at every size', () => {
  const keys = (list) => list.flatMap(([k, , , kids]) => [k, ...(kids ? keys(kids) : [])])
  const first = keys(parts(0))
  assert.equal(new Set(first).size, first.length)
  for (let g = 0; g <= 1.0001; g += 0.01) assert.deepEqual(keys(parts(g)), first)
  assert.ok(!/NaN|undefined|Infinity/.test([0, 0.31, 0.77, 1].map((g) => plantMarkup(g)).join('')))
  assert.equal(stageAt(0), 0)
  assert.equal(stageAt(1), STAGES.length - 1)
})
