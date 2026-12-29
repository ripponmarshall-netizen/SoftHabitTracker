import { html, useEffect, useMemo, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { FLOWERS, flower as flowerOf } from './flowers.js'
import { markup, parts } from './plant.js'
import { Icon } from './icons.js'
import { Sheet } from './ui.js'

const longDay = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })

/** One flower. `locked` shows only its outline; `opening` unfolds it petal by petal. */
export function Flower({ id, locked = false, opening = false }) {
  const drawing = useMemo(() => {
    const list = flowerOf(id).draw()
    return markup(opening ? list.map(([k, tag, a, kids], i) => [k, tag, { ...a, style: `animation-delay:${Math.round(180 + (620 * i) / list.length)}ms` }, kids]) : list)
  }, [id, opening])
  return html`<svg class=${`flower${locked ? ' locked' : ''}${opening ? ' opening' : ''}`} viewBox="-56 -56 112 112" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: drawing }} />`
}

/** Every flower there is: the ones found in full colour, the rest as outlines. */
export function Album({ state }) {
  const [open, setOpen] = useState(null)
  const found = useMemo(() => {
    const m = new Map()
    state.got.forEach((f) => m.set(f.id, [...(m.get(f.id) || []), f]))
    return m
  }, [state.got])
  const wait = S.daysToFlower(state)
  const fresh = S.addDays(S.isoDay(), -1)
  // found ones first, newest at the front, then the ones still to find
  const order = [...[...found.values()].sort((a, b) => (a[0].on < b[0].on ? 1 : -1)).map((f) => flowerOf(f[0].id)), ...FLOWERS.filter((f) => !found.has(f.id))]
  return html`
    <div class="album-head">
      <p><b>${found.size}</b> of ${FLOWERS.length} found</p>
      <span class="thin"><i style=${{ width: `${(found.size / FLOWERS.length) * 100}%` }} /></span>
      <p class="note">${wait === null ? 'Your next plant brings more.' : wait === 1 ? 'The next one opens after one more full day.' : `The next one opens in ${wait} full days.`}</p>
    </div>
    <ul class="album">
      ${order.map((f) => {
        const mine = found.get(f.id)
        return html`
          <li key=${f.id}>
            <button type="button" class=${`tile${mine ? ' found' : ''}`} disabled=${!mine} aria-label=${mine ? f.name : 'Not found yet'} style=${{ '--c': f.tones[0][1] }} onClick=${() => setOpen(f.id)}>
              <${Flower} id=${f.id} locked=${!mine} />
              ${mine && html`<span>${f.name}</span>`}
              ${mine?.length > 1 && html`<em>${mine.length}</em>`}
              ${mine?.length === 1 && mine[0].on >= fresh && html`<em class="new">New</em>`}
            </button>
          </li>`
      })}
    </ul>
    ${state.shelf.length > 0 && html`
      <h3>Plants you’ve grown</h3>
      <ul class="shelf">
        ${state.shelf.map((p, i) => html`
          <li key=${i}><svg viewBox="-150 -385 300 500" role="img" aria-label=${`A plant grown over ${p.days} days`} dangerouslySetInnerHTML=${{ __html: markup(parts(1, { water: 1, flowers: p.flowers })) }} /><b>${p.days} days</b><small>${longDay(p.to)}</small></li>`)}
      </ul>`}
    ${open && html`<${Sheet} title=${flowerOf(open).name} onClose=${() => setOpen(null)}><${Detail} id=${open} found=${found.get(open) || []} /><//>`}`
}

const Detail = ({ id, found }) => html`
  <div class="detail" style=${{ '--c': flowerOf(id).tones[0][1] }}>
    <div class="detail-art"><${Flower} id=${id} /></div>
    <p>${flowerOf(id).line}</p>
    <p class="note">${found.length === 1 ? 'Opened on' : `Opened ${found.length} times, first on`} ${found[0] ? longDay(found[0].on) : ''}</p>
  </div>`

/** The moment a new flower opens. `flowers` are the ones not seen yet. */
export function Reveal({ flowers, total, onDone }) {
  const [at, setAt] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const button = useRef()
  const f = flowerOf(flowers[at].id)
  const last = at === flowers.length - 1
  const next = () => {
    if (!last) return setAt(at + 1)
    setLeaving(true)
    setTimeout(onDone, 320)
    return undefined
  }
  useEffect(() => {
    const was = document.activeElement
    document.documentElement.classList.add('sheet-open')
    return () => { document.documentElement.classList.remove('sheet-open'); was?.focus?.({ preventScroll: true }) }
  }, [])
  useEffect(() => { button.current.focus({ preventScroll: true }) }, [at])
  return html`
    <section class=${`reveal${leaving ? ' leaving' : ''}`} role="dialog" aria-modal="true" aria-label=${`A new flower: ${f.name}`} style=${{ '--c': f.tones[0][1] }}
      onKeyDown=${(e) => { if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape') next() }}>
      <div class="reveal-in" key=${at}>
        <p class="reveal-top">A flower opened on your plant</p>
        <div class="reveal-art">
          <span class="pollen" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => html`<i key=${i} style=${{ '--a': `${i * 36 + (i % 3) * 9}deg`, '--far': `${132 + (i % 4) * 14}px` }} />`)}</span>
          <span class="reveal-turn"><${Flower} id=${f.id} opening /></span>
        </div>
        <h2 class="hand">${f.name}</h2>
        <p class="lead">${f.line}</p>
      </div>
      <button type="button" class="btn" ref=${button} onClick=${next}>${last ? 'Keep it' : 'Next flower'}</button>
      <p class="note">${total - (flowers.length - 1 - at)} of ${FLOWERS.length} found</p>
    </section>`
}
