import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/htm-preact.js'
import { reduced } from './scene.js'

// Small moves for things that change: numbers, words, rows and messages. Their shape and
// timings are adapted from the free motions of transitions.dev by Jakub Antalik, without the
// blur, which is costly on a phone. The styles are under "Moves" in app.css.

const OPEN = 250
const SHUT = 350 // fades for 150, then folds for 200
const WORDS = 150
const ROLL = 700

/** After a change, a little time in which it shows. True while it lasts. */
function useMoment(value, ms) {
  const last = useRef(value)
  const [, done] = useState(0)
  const from = useRef(null)
  if (last.current !== value) {
    from.current = { was: last.current, key: (from.current?.key || 0) + 1, on: !reduced() }
    last.current = value
  }
  const key = from.current?.key
  useEffect(() => {
    if (!from.current?.on) return undefined
    const t = setTimeout(() => { from.current.on = false; done(key) }, ms)
    return () => clearTimeout(t)
  }, [key])
  return from.current?.on ? from.current : null
}

/**
 * A whole number. When it changes, each digit that differs rolls: up as it grows, down as it
 * falls. At rest it is plain text. `small` is the quiet version, for numbers beside words.
 */
export function Num({ value, small = false }) {
  const move = useMoment(value, ROLL)
  if (!move) return html`${value}`
  const now = String(value)
  const was = String(move.was)
  let same = 0
  while (now.length === was.length && now[same] === was[same]) same++
  return html`<span class=${`num${small ? ' small' : ''}`} style=${{ '--way': value > move.was ? 1 : -1 }}>${[...now].map((d, i) => (i < same
    ? d
    : html`<span class="digit" key=${`${move.key}.${i}`} data-was=${was[was.length - now.length + i] || ''} style=${{ '--i': i - same }}><span>${d}</span></span>`))}</span>`
}

/** Words that change in place: the old ones leave, then the new ones come up. */
export function Words({ children: text }) {
  const [shown, show] = useState(text)
  const moved = useRef(false)
  useEffect(() => {
    if (text === shown) return undefined
    moved.current = true
    const t = setTimeout(() => show(text), reduced() ? 0 : WORDS)
    return () => clearTimeout(t)
  }, [text, shown])
  return html`<span key=${shown} class=${`words${text !== shown ? ' out' : moved.current ? ' in' : ''}`}>${shown}</span>`
}

/**
 * Opens and closes the space something takes, so what is below slides instead of jumping.
 * Closing keeps the last content until it is gone. `appear` also opens it the first time.
 */
export function Fold({ show = true, appear = false, tag: Tag = 'div', kind = '', onGone, children }) {
  const el = useRef()
  const kept = useRef(null)
  if (show) kept.current = children
  const [at, go] = useState(() => (!show ? 'none' : appear && !reduced() ? 'shut' : 'rest'))
  useLayoutEffect(() => {
    if (show ? at === 'rest' : at === 'none') return undefined
    if (reduced()) { go(show ? 'rest' : 'none'); if (!show) onGone?.(); return undefined }
    if (at === 'none') { go('shut'); return undefined }
    // While a sheet is on its way out, wait until this can be seen.
    const wait = document.documentElement.classList.contains('sheet-open') ? 200 : 0
    el.current.style.setProperty('--wait', `${wait}ms`)
    void el.current.offsetHeight // the state it starts from has to be drawn first
    go(show ? 'open' : 'shut')
    const t = setTimeout(() => { go(show ? 'rest' : 'none'); if (!show) onGone?.() }, wait + (show ? OPEN : SHUT) + 30)
    return () => clearTimeout(t)
  }, [show, at === 'none'])
  if (at === 'none') return null
  return html`<${Tag} class=${`fold ${kind}`} data-at=${at} ref=${el}><div>${kept.current}</div><//>`
}

/**
 * A list whose rows open and fold as items (with an `id`) come and go.
 * `row(item)` draws one. Whatever is there at the start is simply there.
 */
export function Rows({ items, row }) {
  const kept = useRef(null)
  const [, again] = useState(0)
  const before = kept.current || []
  const next = items.map((item) => ({ item, there: true, fresh: Boolean(kept.current) && (before.find((r) => r.item.id === item.id)?.fresh ?? true) }))
  // One that has just left keeps its place while it folds.
  before.forEach((r, i) => {
    if (items.some((item) => item.id === r.item.id)) return
    const after = before.slice(0, i).reverse().find((b) => next.some((n) => n.item.id === b.item.id))
    next.splice(after ? next.findIndex((n) => n.item.id === after.item.id) + 1 : 0, 0, { ...r, there: false })
  })
  kept.current = next
  const drop = (id) => { kept.current = kept.current.filter((r) => r.there || r.item.id !== id); again((n) => n + 1) }
  return next.map((r) => html`<${Fold} key=${r.item.id} tag="li" kind=${r.fresh ? 'fresh' : ''} show=${r.there} appear=${r.fresh} onGone=${() => drop(r.item.id)}>${row(r.item)}<//>`)
}

/** The message above the page buttons. It rises, changes its words in place, and sinks away. */
export function Toast({ toast, onUndo }) {
  const last = useRef(null)
  const [, again] = useState(0)
  if (toast) last.current = toast
  useEffect(() => {
    if (toast || !last.current) return undefined
    const t = setTimeout(() => { last.current = null; again((n) => n + 1) }, reduced() ? 0 : OPEN)
    return () => clearTimeout(t)
  }, [toast])
  const t = last.current
  return html`
    <div class="toast-place" role="status">
      ${t && html`<div class=${`toast${toast ? '' : ' leaving'}`}><${Words}>${t.text}<//>${t.undo && html`<button type="button" disabled=${!toast} onClick=${onUndo}>Undo</button>`}</div>`}
    </div>`
}

/** Which side something new comes from, for `data-from`. Nothing at first, then 'right' as `at` grows and 'left' as it falls. */
export function useSide(at) {
  const last = useRef(at)
  const side = useRef(undefined)
  if (last.current !== at) {
    side.current = at > last.current ? 'right' : 'left'
    last.current = at
  }
  return side.current
}
