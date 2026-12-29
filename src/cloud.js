import { useEffect, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { adopt, isBare, merge, same } from './merge.js'

// Sign-in and saving with Neon. The phone's own copy always comes first, so the app opens
// and works with no signal and no account. Signed in, the same plant is also kept in the
// account (neon/schema.sql), and any phone signed in to it gets that plant.
//
// Neon Auth keeps the session in its own cookie. This site and Neon are different sites, so
// a browser can refuse that cookie: iPhones keep it from iOS 26.2. If it is refused, signing
// in works but nothing stays signed in, and the app says so ("blocked").
//
// These two addresses are public. What protects a plant is the sign-in and the database's own
// rules: each account can only read its own row.

export const AUTH_URL = 'https://ep-falling-brook-bndfp4m6.neonauth.c-10.us-east-2.aws.neon.tech/neondb/auth'
export const DATA_URL = 'https://ep-falling-brook-bndfp4m6.apirest.c-10.us-east-2.aws.neon.tech/neondb/rest/v1'
const KEY = 'softhabits:account'
const keptKey = (uid) => `softhabits:kept:${uid}`
const WAIT = 1500 // after a change, so a run of ticks is one save

/** The preview page can't reach Neon. */
export const available = () => typeof document !== 'undefined' && !('preview' in document.documentElement.dataset)

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }

/*
 * account: what this phone knows about the account.
 *   user   who is signed in, { id, email }, or null
 *   ended  the sign-in ran out, rather than the person signing out
 *   uid    whose plant is on this phone, even after a sign-in runs out
 *   rev    the account's revision this phone last agreed with
 *   base   the plant at that revision
 *   fresh  everything was cleared here, so the next plant replaces the account's
 */
const nobody = { user: null, ended: false, uid: '', email: '', rev: 0, base: null, fresh: false }
let account = { ...nobody, ...read(KEY) }
let status = { name: 'idle', at: 0, text: '' } // idle, busy, saved, offline, choose, problem
let app = null // { get, put } from the app
let theirs = null // the account's plant, while the person chooses
const listeners = new Set()
const tell = () => listeners.forEach((fn) => fn())
const setAccount = (change) => { account = { ...account, ...change }; write(KEY, account); tell() }
const setStatus = (name, text = '') => { status = { name, text, at: name === 'saved' ? Date.now() : status.at }; tell() }

export function useCloud() {
  const [, again] = useState(0)
  useEffect(() => { const fn = () => again((n) => n + 1); listeners.add(fn); return () => listeners.delete(fn) }, [])
  return { user: account.user, ended: account.ended, email: account.email, status, theirs }
}

export class CloudError extends Error { constructor(code, message) { super(message); this.code = code } }
const OFFLINE = 'No connection. Your plant is safe on this phone.'
const MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: 'That email and password don’t match.',
  USER_ALREADY_EXISTS: 'There’s already an account for that email. Sign in instead.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'There’s already an account for that email. Sign in instead.',
  EMAIL_PASSWORD_SIGN_UP_DISABLED: 'New accounts are closed. Sign in with the one you have.',
  PASSWORD_TOO_SHORT: 'Use at least 8 characters.',
  PASSWORD_TOO_LONG: 'That password is too long.',
  INVALID_EMAIL: 'That doesn’t look like an email address.',
  INVALID_OTP: 'That code isn’t right. Check the email and try again.',
  OTP_EXPIRED: 'That code has run out. Send a new one.',
  TOO_MANY_ATTEMPTS: 'Too many tries. Send a new code.',
}
const BLOCKED = 'Your account is fine, but this browser didn’t keep the sign-in. On an iPhone, update to iOS 26.2 or later and try again. Your plant is still on this phone.'

async function call(url, options) {
  const stop = new AbortController()
  const t = setTimeout(() => stop.abort(), 20000)
  try {
    const res = await fetch(url, { ...options, signal: stop.signal })
    const text = await res.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch { /* not JSON */ }
    return { res, json }
  } catch { throw new CloudError('offline', OFFLINE) } finally { clearTimeout(t) }
}

// ---------------------------------------------------------------- signing in

async function auth(path, body) {
  const { res, json } = await call(AUTH_URL + path, body
    ? { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { credentials: 'include' })
  if (res.ok) return { res, json }
  const code = json?.code || `HTTP_${res.status}`
  throw new CloudError(code, MESSAGES[code] || (res.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'Signing in had a problem. Try again in a moment.'))
}

let pass = null // { token, until }: a short-lived pass for the database, kept in memory only
const until = (token) => { try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 } catch { return 0 } }
/** Who the browser is signed in as, or null. Fetches a new pass on the way. */
async function session() {
  const { res, json } = await auth('/get-session')
  if (!json?.user?.id) { pass = null; return null }
  const token = res.headers.get('set-auth-jwt')
  if (token) pass = { token, until: until(token) }
  return { id: String(json.user.id), email: String(json.user.email || '') }
}

/** Someone else's plant steps aside, and comes back when they next sign in here. */
function changeOwner(user) {
  if (account.uid === user.id) return setAccount({ user, email: user.email, ended: false })
  if (account.uid) {
    if (!write(keptKey(account.uid), { state: app.get(), rev: account.rev, base: account.base })) throw new CloudError('full', 'This phone has no room to keep the other plant, so nothing was changed.')
    const kept = read(keptKey(user.id))
    const state = kept?.state && S.clean(kept.state)
    app.put(() => state || null)
    return setAccount({ ...nobody, user, uid: user.id, email: user.email, rev: state ? kept.rev : 0, base: state ? kept.base : null })
  }
  return setAccount({ ...nobody, user, uid: user.id, email: user.email })
}

async function finish() {
  pass = null
  const user = await session()
  if (!user) throw new CloudError('blocked', BLOCKED)
  changeOwner(user)
  await sync(true)
}
export async function signIn(email, password) {
  await auth('/sign-in/email', { email: email.trim(), password, rememberMe: true })
  await finish()
}
export async function signUp(email, password) {
  // Neon Auth asks for a name. The app doesn't use one.
  await auth('/sign-up/email', { name: 'Soft Habits', email: email.trim(), password, rememberMe: true })
  await finish()
}
export const sendCode = (email) => auth('/email-otp/request-password-reset', { email: email.trim() })
export async function newPassword(email, otp, password) {
  await auth('/email-otp/reset-password', { email: email.trim(), otp: otp.trim(), password })
  await signIn(email, password)
}
/** Signs out and takes the plant off this phone, but only once the account has all of it. */
export async function signOut() {
  await sync(true)
  const mine = app.get()
  if (mine && !same(mine, account.base)) throw new CloudError('unsaved', 'Your latest changes aren’t in your account yet. Try again when you’re connected.')
  try { await auth('/sign-out', {}) } catch (e) { if (e.code === 'offline') throw e }
  pass = null
  clearTimeout(timer)
  app.put(() => null)
  setAccount({ ...nobody, email: account.email })
  setStatus('idle')
}

// ---------------------------------------------------------------- the account's copy

async function token() {
  if (pass && pass.until - 60000 > Date.now()) return pass.token
  const user = await session()
  if (!user || user.id !== account.user?.id) {
    setAccount({ user: null, ended: true })
    throw new CloudError('ended', 'Your sign-in has run out. Sign in again to keep saving.')
  }
  if (!pass) throw new CloudError('http', 'Saving had a problem. It will try again.')
  return pass.token
}
async function data(path, body, leaving, again) {
  const t = await token()
  const { res, json } = await call(DATA_URL + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${t}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
    keepalive: Boolean(leaving && body && JSON.stringify(body).length < 60000),
  })
  if (res.status === 401 && !again) { pass = null; return data(path, body, leaving, true) }
  if (!res.ok) throw new CloudError('http', 'Saving had a problem. It will try again.')
  return json
}

/** Brings in what the account has. Nothing on this phone is lost by it. */
function take(rev, raw) {
  if (!raw) return setAccount({ rev: 0, base: null }) // the account is empty: this phone's plant goes up
  if (raw.v > S.VERSION) throw new CloudError('unread', 'Your account was saved by a newer version of the app. Close and reopen this one.')
  const other = S.clean(raw)
  if (!other) throw new CloudError('unread', 'The copy in your account couldn’t be read, so it was left alone.')
  const mine = app.get()
  // The last copy both sides had may be from an older version of the app.
  const base = account.base && (S.clean(account.base) || account.base)
  // Another phone started over since. What was cleared here was an older plant, not that one.
  const replaced = Boolean(base) && other.id !== base.id
  if (!mine) {
    if (!account.fresh || replaced) { app.put(() => other); return setAccount({ rev, base: other, fresh: false }) }
  } else if ((!base && !account.fresh) || (replaced && mine.id !== base.id && mine.id !== other.id)) {
    // Two plants that were never the same one.
    if (isBare(mine)) { app.put(() => other); return setAccount({ rev, base: other, fresh: false }) }
    if (!isBare(other) && !same(mine, other)) { theirs = { rev, state: other }; throw new CloudError('choose', '') }
  } else if (!account.fresh) app.put((now) => merge(now, other, base))
  return setAccount({ rev, base: other })
}

let running = null
let next = null
let timer
/** Saves, after first looking for changes from another phone if `look` is set. */
export function sync(look = false, leaving = false) {
  if (!available() || !account.user || !app) return Promise.resolve()
  if (running) { next = { look: look || next?.look }; return running.then(() => running) }
  clearTimeout(timer)
  running = work(look, leaving).finally(() => {
    running = null
    const then = next
    next = null
    if (then && status.name !== 'offline') sync(then.look)
  })
  return running
}
async function work(look, leaving) {
  try {
    setStatus('busy')
    if (look) {
      const [row] = await data('/gardens?select=rev,state')
      if (!row) take(0, null)
      else if (row.rev !== account.rev) take(row.rev, row.state)
    }
    for (let i = 0; i < 6; i++) {
      const mine = app.get()
      if (!mine || same(mine, account.base)) break
      const got = await data('/rpc/save_garden', { p_state: mine, p_base: account.rev }, leaving)
      if (got.ok) setAccount({ rev: got.rev, base: mine, fresh: false })
      else take(got.rev, got.state)
    }
    setStatus('saved')
  } catch (e) {
    if (e.code === 'offline') setStatus('offline', e.message)
    else if (e.code === 'choose') setStatus('choose')
    else if (e.code === 'ended') setStatus('idle')
    else setStatus('problem', e.message || 'Saving had a problem. It will try again.')
  }
}

/** The person had two different plants and picked one. The other's flowers are kept with it. */
export function choose(which) {
  const { rev, state: other } = theirs
  theirs = null
  setAccount({ rev, base: other, fresh: false })
  app.put((mine) => (which === 'account' ? adopt(other, mine) : adopt(mine, other)))
  return sync()
}

/** Everything was cleared on this phone. The next plant replaces the account's. */
export const cleared = () => { if (account.uid) setAccount({ fresh: true }) }

/** Called by the app whenever its plant changes. */
export function changed() {
  if (!account.user || !available() || status.name === 'choose') return
  clearTimeout(timer)
  timer = setTimeout(() => sync(), WAIT)
}
/** Hooks the app up. Looks for changes on opening, on coming back and when the signal returns. */
export function connect(hooks) {
  app = hooks
  if (!available()) return () => {}
  const look = () => { if (status.name !== 'choose') sync(true) }
  const seen = () => {
    if (!document.hidden) return look()
    if (account.user && app.get() && !same(app.get(), account.base)) sync(false, true)
    return undefined
  }
  look()
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('online', look)
  return () => { document.removeEventListener('visibilitychange', seen); window.removeEventListener('online', look) }
}
