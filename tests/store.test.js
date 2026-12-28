import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/store.js'
import { scene, SCENES } from '../src/demo.js'

const now = new Date(2026, 11, 28, 9, 0)
const today = '2026-12-28'

test('days are local, and weeks start on Monday', () => {
  assert.equal(S.isoDay(new Date(2026, 11, 28, 23, 59)), today)
  assert.equal(S.weekStart('2027-01-03'), '2026-12-28')
  const four = S.fourWeeks('2026-12-30')
  assert.equal(four.length, 28)
  assert.equal(four[0], '2026-12-07')
  assert.equal(four[27], '2027-01-03')
})

test('checking in together adds a day, and nothing takes it away', () => {
  let s = scene('morning', now)
  const before = S.daysTogether(s)
  s = S.checkIn(s, today, 'me', 'rough', '  hard morning ')
  assert.equal(S.daysTogether(s), before + 1)
  assert.equal(S.checkinOf(s, today, 'me').line, 'hard morning')
  s = S.checkIn(s, today, 'me', 'good')
  s = S.setBreak(s, true)
  for (const h of s.habits) s = S.setTick(s, today, h.id, null)
  s = S.removeHabit(s, 'walk')
  assert.equal(S.daysTogether(s), before + 1)
})

test('a smaller version counts, and a day set aside does not spoil it', () => {
  let s = scene('morning', now)
  assert.equal(S.dayComplete(s, today), false)
  s = S.setTick(s, today, 'read', 'small')
  s = S.setTick(s, today, 'stretch', 'rest')
  assert.equal(S.dayComplete(s, today), true)
  s = S.setTick(s, today, 'read', null)
  assert.equal(S.tickOf(s, today, 'read'), undefined)
})

test('a new habit needs a name and a choice about who sees it', () => {
  const s = scene('new', now)
  assert.equal(S.addHabit(s, { name: 'Read' }).habits.length, 0)
  assert.equal(S.addHabit(s, { name: '  ', shared: true }).habits.length, 0)
  const t = S.addHabit(s, { name: 'Read', shared: false, days: [1, 3] })
  assert.equal(t.habits.length, 1)
  assert.equal(S.daysText(t.habits[0].days), 'Mon, Wed')
  assert.equal(S.habitsFor(t, today).length, 1)
  assert.equal(S.habitsFor(t, '2026-12-29').length, 0)
})

test('changes never touch the state they were given', () => {
  const s = scene('morning', now)
  const copy = structuredClone(s)
  S.setTick(s, today, 'read', 'done')
  S.checkIn(s, today, 'me', 'good')
  S.sendNote(s, 'me', 'hi')
  S.editHabit(s, 'walk', { shared: false })
  assert.deepEqual(s, copy)
})

test('every preview day loads', () => {
  for (const [id] of SCENES) assert.equal(scene(id, now).scene, id)
})
