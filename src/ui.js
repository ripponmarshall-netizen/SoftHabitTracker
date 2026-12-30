import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/htm-preact.js'
import { Icon } from './icons.js'
import { Num } from './motion.js'

const CLOSE_MS = 250
let gone = -1e4 // when the last sheet went, so one that takes its place keeps the page dim

/** A panel that slides up. Closes by the cross, a tap outside, Escape or a pull down.
 *  `fixed` stays until one of its own buttons is pressed. `kind` is an extra class. */
export function Sheet({ title, onClose, fixed = false, kind = '', children }) {
  const [at, setAt] = useState('new') // new, open, closing
  const back = useRef()
  const panel = useRef()
  const drag = useRef(null)
  const leaving = useRef(0) // the timer that ends it, once it is on its way out
  const opener = useRef(typeof document === 'undefined' ? null : document.activeElement)
  const close = () => {
    if (at === 'closing' || fixed) return
    setAt('closing')
    leaving.current = setTimeout(onClose, CLOSE_MS)
  }
  // Slides from its edge on the open clock and leaves on a shorter one, from wherever it is.
  useLayoutEffect(() => {
    if (performance.now() - gone < 80) back.current.classList.add('kept')
    void panel.current.offsetHeight // drawn below the edge first
    setAt('open')
    return () => {
      if (leaving.current) clearTimeout(leaving.current) // another sheet took its place, and must stay
      else gone = performance.now()
    }
  }, [])
  useEffect(() => {
    panel.current.focus({ preventScroll: true })
    document.documentElement.classList.add('sheet-open')
    return () => {
      document.documentElement.classList.remove('sheet-open')
      opener.current?.focus?.({ preventScroll: true })
    }
  }, [])
  const onKey = (e) => {
    if (e.key === 'Escape') return close()
    if (e.key !== 'Tab') return
    const items = [...panel.current.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea, a[href]')]
    if (!items.length) return
    const edge = e.shiftKey ? items[0] : items[items.length - 1]
    if (document.activeElement === edge || (e.shiftKey && document.activeElement === panel.current)) {
      e.preventDefault()
      ;(e.shiftKey ? items[items.length - 1] : items[0]).focus()
    }
  }
  // Held, it follows the finger and the page behind brightens. Let go past about a third or
  // with a flick, it leaves; otherwise it slides back. Adapted from transitions.dev.
  const down = (e) => {
    if (fixed || at !== 'open' || e.target.closest('button')) return
    drag.current = { y: e.clientY, d: 0, last: e.clientY, t: e.timeStamp, speed: 0, size: panel.current.offsetHeight || 1 }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* the finger is already gone */ }
    back.current.classList.add('held')
  }
  const move = (e) => {
    const g = drag.current
    if (!g) return
    const ms = e.timeStamp - g.t
    if (ms > 0) g.speed = 0.6 * ((e.clientY - g.last) / ms) + 0.4 * g.speed
    g.last = e.clientY
    g.t = e.timeStamp
    const d = e.clientY - g.y
    g.d = d > 0 ? d : kind ? 0 : Math.max(-14, d * 0.2) // it gives a little when pulled up
    panel.current.style.translate = `0 ${g.d}px`
    back.current.style.setProperty('--dim', String(1 - Math.min(1, Math.max(0, g.d / g.size))))
  }
  const up = (e) => {
    const g = drag.current
    if (!g) return
    drag.current = null
    const flick = g.speed > 0.6 && e.timeStamp - g.t < 80
    const leave = e.type !== 'pointercancel' && g.d > 0 && (flick || g.d > Math.min(120, g.size * 0.3))
    void panel.current.offsetHeight // the last place it was held, before it moves by itself
    back.current.classList.remove('held')
    back.current.style.removeProperty('--dim')
    if (leave) { back.current.dataset.at = 'closing'; close() }
    panel.current.style.translate = ''
  }
  return html`
    <div class="sheet-backdrop" data-at=${at} ref=${back} onClick=${(e) => e.target === e.currentTarget && close()}>
      <section class=${`sheet ${kind}`} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${panel} onKeyDown=${onKey}>
        <div class="sheet-top" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
          ${!fixed && html`<div class="sheet-grabber" />`}
          <div class="sheet-head">
            <h2>${title}</h2>
            ${!fixed && html`<button type="button" class="icon-btn" aria-label="Close" onClick=${close}><${Icon} name="close" size=${20} width=${2} /></button>`}
          </div>
        </div>
        ${typeof children === 'function' ? children(close) : children}
      </section>
    </div>`
}

/** A number with a button on each side. */
export const Stepper = ({ label, value, min, max, onChange }) => html`
  <div class="stepper" role="group" aria-label=${label}>
    <button type="button" class="icon-btn" aria-label="Fewer" disabled=${value <= min} onClick=${() => onChange(value - 1)}><${Icon} name="minus" size=${20} width=${2} /></button>
    <b role="status"><${Num} small value=${value} /></b>
    <button type="button" class="icon-btn" aria-label="More" disabled=${value >= max} onClick=${() => onChange(value + 1)}><${Icon} name="plus" size=${20} width=${2} /></button>
  </div>`

/** Two to four choices in a pill. `value` may be null: then nothing is picked yet. */
export function Segmented({ label, value, options, onChange }) {
  const at = options.findIndex(([v]) => v === value)
  return html`
    <div class="segmented" role="radiogroup" aria-label=${label} style=${{ '--n': options.length, '--at': Math.max(0, at) }}>
      ${at >= 0 && html`<span class="thumb" />`}
      ${options.map(([v, text]) => html`
        <button type="button" role="radio" key=${String(v)} aria-checked=${v === value} class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${text}</button>`)}
    </div>`
}

