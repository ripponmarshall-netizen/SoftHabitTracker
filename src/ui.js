import { html, useEffect, useRef, useState } from '../vendor/htm-preact.js'
import { Icon } from './icons.js'

const CLOSE_MS = 280

/** A panel that slides up. Closes by the cross, a tap outside, Escape or a pull down.
 *  `fixed` stays until one of its own buttons is pressed. `kind` is an extra class. */
export function Sheet({ title, onClose, fixed = false, kind = '', children }) {
  const [closing, setClosing] = useState(false)
  const panel = useRef()
  const from = useRef(null)
  const opener = useRef(typeof document === 'undefined' ? null : document.activeElement)
  const close = () => {
    if (closing || fixed) return
    setClosing(true)
    setTimeout(onClose, CLOSE_MS)
  }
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
  const down = (e) => {
    if (fixed || e.target.closest('button')) return
    from.current = e.clientY
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = (e) => {
    if (from.current === null) return
    panel.current.style.transform = `translateY(${Math.max(0, e.clientY - from.current)}px)`
  }
  const up = (e) => {
    if (from.current === null) return
    const far = e.clientY - from.current > 90
    from.current = null
    if (far) close()
    else panel.current.style.transform = ''
  }
  return html`
    <div class=${`sheet-backdrop${closing ? ' closing' : ''}`} onClick=${(e) => e.target === e.currentTarget && close()}>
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
    <b role="status">${value}</b>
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

