import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import * as S from '../src/store.js'
import { adopt, merge, same } from '../src/merge.js'

const D0 = '2026-12-28'
const at = (i) => S.addDays(D0, i)
const habit = (name) => ({ name, icon: 'book', colour: 'sage', when: 'any', days: S.EVERY_DAY })
const plant = (n, level = 'soft') => {
  let s = S.start({ days: 30, level, habits: ['a', 'b', 'c', 'd'].map(habit) }, D0)
  for (let i = 0; i < n; i++) { s = S.closeDays(s, at(i)); for (let j = 1; j <= 4; j++) s = S.setTick(s, at(i), `h${j}`, true, at(i), () => 0) }
  return S.closeDays(s, at(n))
}

// ---------------------------------------------------------------- putting two copies together

test('changes made on two phones are both kept', () => {
  const base = plant(3)
  const mine = S.setTick(S.addHabit(base, habit('Mine'), at(3)), at(3), 'h1', true, at(3))
  const theirs = S.setTick(S.setTick(base, at(3), 'h2', true, at(3)), at(2), 'h4', false, at(3))
  const both = merge(mine, theirs, base)
  assert.deepEqual(both.days[at(3)].done.sort(), ['h1', 'h2'])
  assert.deepEqual(both.days[at(2)].done, ['h1', 'h2', 'h3'])
  assert.equal(both.habits.at(-1).name, 'Mine')
  assert.ok(same(merge(theirs, mine, base).days, both.days))
})

test('one side unchanged takes the other as it is', () => {
  const base = plant(2)
  const newer = S.setTick(base, at(2), 'h1', true, at(2))
  assert.ok(same(merge(base, newer, base), newer))
  assert.ok(same(merge(newer, base, base), newer))
})

test('habits added on two phones at once stay two habits with their own ticks', () => {
  const base = plant(1)
  const mine = S.setTick(S.addHabit(base, habit('Run'), at(1)), at(1), 'h5', true, at(1))
  const theirs = S.addHabit(base, habit('Paint'), at(1))
  const both = merge(mine, theirs, base)
  const run = both.habits.find((h) => h.name === 'Run')
  assert.equal(both.habits.length, 6)
  assert.notEqual(run.id, both.habits.find((h) => h.name === 'Paint').id)
  assert.deepEqual(both.days[at(1)].done, [run.id])
})

test('a flower opened on each phone for the same week is kept, with one on the plant', () => {
  let base = plant(6)
  const tick = (s, r) => ['h1', 'h2'].reduce((x, h) => S.setTick(x, at(6), h, true, at(6), r), s)
  const both = S.bloom(merge(tick(base, () => 0), tick(base, () => 0.9), base), at(6))
  assert.equal(S.collected(both).size, 2)
  assert.equal(S.onPlant(both).length, 1)
})

test('starting over from nothing is not undone by the old plant', () => {
  const base = plant(5)
  const again = S.start({ days: 45, level: 'soft', habits: [habit('New')] }, at(5))
  const old = S.setTick(base, at(5), 'h1', true, at(5))
  assert.ok(same(merge(again, old, base), again))
  assert.ok(same(merge(old, again, base), again))
})

test('keeping one of two plants keeps the flowers of both', () => {
  const [a, b] = [plant(7), plant(14)]
  const kept = adopt(a, b)
  assert.equal(S.wholeDays(kept), 7)
  assert.equal(kept.got.length, 3)
  assert.equal(S.onPlant(S.bloom(kept, at(7))).length, 1)
  assert.ok(S.clean(kept, at(7)))
})

test('glasses counted on two phones keep the higher count, and never count one twice', () => {
  const base = S.setCount(S.start({ days: 30, level: 'hard', habits: [{ ...habit('Drink water'), times: 6 }] }, D0), D0, 'h1', 2, D0)
  const drink = (s, n) => S.setCount(s, D0, 'h1', n, D0)
  const count = (s) => S.countOn(s, D0, s.habits[0])
  assert.equal(count(merge(drink(base, 4), drink(base, 3), base)), 4)
  assert.equal(count(merge(drink(base, 1), base, base)), 1, 'one taken off stays off')
  const full = merge(drink(base, 6), drink(base, 4), base)
  assert.equal(count(full), 6)
  assert.equal(S.wholeDays(full), 1)
})

test('a pause planned on one phone reaches the other, and the longer of two changes stays', () => {
  const base = plant(3, 'hard')
  const paused = S.planPause(base, at(4), 3, at(3))
  const ticked = S.setTick(base, at(3), 'h1', true, at(3))
  assert.deepEqual(merge(ticked, paused, base).pauses, paused.pauses)
  assert.deepEqual(merge(S.planPause(paused, at(4), 1, at(3)), S.planPause(paused, at(4), 6, at(3)), paused).pauses, [{ from: at(4), to: at(10) }])
  assert.deepEqual(merge(S.endPause(paused, at(3)), S.setTick(paused, at(3), 'h1', true, at(3)), paused).pauses, [])
})

// ---------------------------------------------------------------- phones and an account, with a stand-in for Neon

const server = { users: {}, rows: {}, down: false }
const jwt = (id) => `x.${btoa(JSON.stringify({ sub: id, exp: Date.now() / 1000 + 900 }))}.x`
const answer = (status, body, headers) => ({ ok: status < 400, status, headers: new Headers(headers), text: async () => (body === undefined ? '' : JSON.stringify(body)) })
/** One phone: its own storage, its own cookie and its own copy of the app's saving code. */
let phones = 0
async function phone(state = null, { keepsCookie = true, storage = {} } = {}) {
  let cookie = null
  const p = { state, storage, today: D0 }
  const world = {
    localStorage: { getItem: (k) => storage[k] ?? null, setItem: (k, v) => { storage[k] = String(v) }, removeItem: (k) => { delete storage[k] } },
    fetch: async (url, o = {}) => {
      if (server.down) throw new TypeError('no network')
      const body = o.body && JSON.parse(o.body)
      const path = url.replace(/^.*(\/auth|\/rest\/v1)/, '')
      if (path === '/sign-up/email') { if (server.users[body.email]) return answer(422, { code: 'USER_ALREADY_EXISTS' }); server.users[body.email] = body.password; if (keepsCookie) cookie = body.email; return answer(200, {}) }
      if (path === '/sign-in/email') { if (server.users[body.email] !== body.password) return answer(401, { code: 'INVALID_EMAIL_OR_PASSWORD' }); if (keepsCookie) cookie = body.email; return answer(200, {}) }
      if (path === '/sign-out') { cookie = null; return answer(200, {}) }
      if (path === '/get-session') return cookie ? answer(200, { user: { id: `id-${cookie}`, email: cookie } }, { 'set-auth-jwt': jwt(cookie) }) : answer(200, null)
      const me = JSON.parse(atob(o.headers.Authorization.split('.')[1])).sub
      const row = server.rows[me]
      if (path.startsWith('/gardens')) return answer(200, row ? [row] : [])
      if (body.p_base === 0 && !row) { server.rows[me] = { rev: 1, state: body.p_state }; return answer(200, { ok: true, rev: 1 }) }
      if (row && row.rev === body.p_base) { server.rows[me] = { rev: row.rev + 1, state: body.p_state }; return answer(200, { ok: true, rev: row.rev + 1 }) }
      return answer(200, { ok: false, rev: row?.rev || 0, state: row?.state || null })
    },
  }
  p.enter = () => Object.assign(globalThis, { document: { documentElement: { dataset: {} }, addEventListener() {}, removeEventListener() {} }, window: { addEventListener() {}, removeEventListener() {} } }, world)
  p.drop = () => { cookie = null }
  p.enter()
  p.cloud = await import(`../src/cloud.js?phone=${phones++}`)
  p.cloud.connect({ get: () => p.state, put: (fn) => { p.state = fn(p.state) } })
  p.do = async (fn) => { p.enter(); return fn(p.cloud) }
  await p.do((c) => c.sync(true))
  return p
}
const reset = () => { server.users = {}; server.rows = {}; server.down = false }
const row = (email) => server.rows[email]

test('the plant already on a phone goes up on the first sign-in, and a second phone gets it', async () => {
  reset()
  const before = plant(8)
  const a = await phone(before)
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  assert.ok(same(a.state, before))
  assert.ok(same(row('a@x.test').state, before))
  const b = await phone(null)
  await b.do((c) => c.signIn('a@x.test', 'long enough'))
  assert.ok(same(b.state, before))
  assert.equal(b.state.got.length, 1)
})

test('an empty phone or a barely started plant never replaces the one in the account', async () => {
  reset()
  const a = await phone(plant(8))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const b = await phone(plant(0))
  await b.do((c) => c.signIn('a@x.test', 'long enough'))
  assert.ok(same(b.state, a.state))
  assert.equal(row('a@x.test').rev, 1)
})

test('days ticked with no signal are saved later and joined with the other phone', async () => {
  reset()
  const a = await phone(plant(3))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const b = await phone(null)
  await b.do((c) => c.signIn('a@x.test', 'long enough'))
  server.down = true
  a.state = S.setTick(a.state, at(3), 'h1', true, at(3))
  await a.do((c) => c.sync())
  assert.equal(a.state.days[at(3)].done.length, 1)
  server.down = false
  b.state = S.setTick(b.state, at(3), 'h2', true, at(3))
  await b.do((c) => c.sync())
  await a.do((c) => c.sync(true))
  await b.do((c) => c.sync(true))
  assert.deepEqual([...a.state.days[at(3)].done].sort(), ['h1', 'h2'])
  assert.ok(same(a.state, b.state))
  assert.ok(same(row('a@x.test').state, a.state))
})

test('two different plants wait for the person to choose, and nothing is saved until then', async () => {
  reset()
  const a = await phone(plant(8))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const own = plant(2)
  const b = await phone(own)
  await b.do((c) => c.signIn('a@x.test', 'long enough'))
  assert.ok(same(b.state, own))
  assert.equal(row('a@x.test').rev, 1)
  await b.do((c) => c.choose('account'))
  assert.equal(S.wholeDays(b.state), 8)
})

test('signing out waits until everything is saved, then clears the phone', async () => {
  reset()
  const a = await phone(plant(3))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  a.state = S.setTick(a.state, at(3), 'h1', true, at(3))
  server.down = true
  await assert.rejects(a.do((c) => c.signOut()), /aren’t in your account/)
  assert.ok(a.state)
  server.down = false
  const last = a.state
  await a.do((c) => c.signOut())
  assert.equal(a.state, null)
  assert.ok(same(row('a@x.test').state, last))
})

test('one person’s plant never goes into another person’s account', async () => {
  reset()
  const a = await phone(plant(8))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  a.drop() // the sign-in runs out rather than being signed out
  a.state = S.setTick(a.state, at(8), 'h1', true, at(8))
  const last = a.state
  await a.do((c) => c.signUp('b@x.test', 'long enough'))
  assert.equal(a.state, null)
  assert.equal(row('b@x.test'), undefined)
  a.state = plant(1)
  await a.do((c) => c.sync())
  assert.equal(S.wholeDays(row('b@x.test').state), 1)
  await a.do((c) => c.signIn('a@x.test', 'long enough'))
  assert.ok(same(a.state, last))
  assert.ok(same(row('a@x.test').state, last))
})

test('a sign-in that runs out keeps the plant, and signing in again catches up', async () => {
  reset()
  const a = await phone(plant(3))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const again = await phone(a.state, { storage: a.storage }) // reopened, with the cookie gone
  assert.ok(same(again.state, a.state))
  again.state = S.setTick(again.state, at(3), 'h1', true, at(3))
  await again.do((c) => c.signIn('a@x.test', 'long enough'))
  assert.ok(same(row('a@x.test').state, again.state))
})

test('clearing everything lets the next plant replace the one in the account', async () => {
  reset()
  const a = await phone(plant(8))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  await a.do((c) => c.cleared())
  a.state = null
  await a.do((c) => c.sync(true))
  assert.equal(a.state, null)
  a.state = plant(0)
  await a.do((c) => c.sync())
  assert.ok(same(row('a@x.test').state, a.state))
})

test('two phones that were both cleared and started again ask which plant to keep', async () => {
  reset()
  const a = await phone(plant(8))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const b = await phone(null)
  await b.do((c) => c.signIn('a@x.test', 'long enough'))
  for (const p of [a, b]) { await p.do((c) => c.cleared()); p.state = plant(p === a ? 2 : 4) }
  const [first, second] = [a.state, b.state]
  await a.do((c) => c.sync())
  await b.do((c) => c.sync())
  assert.ok(same(row('a@x.test').state, first), 'the first one is not replaced without asking')
  assert.ok(same(b.state, second))
  await b.do((c) => c.choose('phone'))
  assert.equal(row('a@x.test').state.id, second.id)
  await a.do((c) => c.sync(true))
  assert.ok(same(a.state, b.state))
})

test('a phone that was only cleared gets the plant that another phone started since', async () => {
  reset()
  const a = await phone(plant(8))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const b = await phone(null)
  await b.do((c) => c.signIn('a@x.test', 'long enough'))
  for (const p of [a, b]) { await p.do((c) => c.cleared()); p.state = null }
  a.state = plant(2)
  await a.do((c) => c.sync())
  await b.do((c) => c.sync(true))
  assert.ok(same(b.state, a.state))
  b.state = S.setTick(b.state, at(2), 'h1', true, at(2))
  await b.do((c) => c.sync())
  await a.do((c) => c.sync(true))
  assert.ok(same(a.state, b.state))
})

test('an account saved by the version before counts and pauses joins up with this one', async () => {
  reset()
  const a = await phone(plant(3))
  await a.do((c) => c.signUp('a@x.test', 'long enough'))
  const old = (s) => JSON.parse(JSON.stringify({ ...s, v: 2, pauses: undefined, habits: s.habits.map(({ times, ...h }) => h) }))
  const kept = JSON.parse(a.storage['softhabits:account'])
  a.storage['softhabits:account'] = JSON.stringify({ ...kept, base: old(kept.base) })
  row('a@x.test').rev += 1
  row('a@x.test').state = old(S.setTick(row('a@x.test').state, at(3), 'h2', true, at(3)))
  // the other phone, still on the older app, changed a name too
  row('a@x.test').state.habits[0].name = 'Renamed'
  const again = await phone(S.setTick(a.state, at(3), 'h1', true, at(3)), { storage: a.storage })
  await again.do((c) => c.signIn('a@x.test', 'long enough'))
  assert.deepEqual([...again.state.days[at(3)].done].sort(), ['h1', 'h2'])
  assert.equal(again.state.habits[0].name, 'Renamed')
  assert.equal(row('a@x.test').state.v, S.VERSION)
})

test('a browser that drops the sign-in says so and keeps the plant', async () => {
  reset()
  const own = plant(2)
  const a = await phone(own, { keepsCookie: false })
  await assert.rejects(a.do((c) => c.signUp('a@x.test', 'long enough')), /iOS 26\.2/)
  assert.ok(same(a.state, own))
})

test('the offline list has every file the app loads', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8')
  readdirSync(new URL('../src', import.meta.url)).filter((f) => f.endsWith('.js')).forEach((f) => assert.ok(sw.includes(`'${f.slice(0, -3)}'`), `${f} is not in sw.js`))
})
