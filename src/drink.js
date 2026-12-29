import { html, useEffect, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { Icon } from './icons.js'
import { Num } from './motion.js'
import { createWater, DARK, heightAt, LIGHT } from './water.js'

// Drinking water: a sheet that fills as the day's glasses go down. The water itself is water.js.

const BOTTLE = 2 // glasses in a bottle

/** Habits that get the water. The drop picture alone could also be watering the garden. */
export const isWater = (h) => h.icon === 'drop' && (h.times > 1 || /\b(drink|hydrat|glass|bottle)|\bwater$/i.test(h.name))
/** '3 of 6 glasses', or '1 of 3 times' for anything else. */
export const countText = (h, n) => `${n} of ${h.times} ${isWater(h) ? (h.times === 1 ? 'glass' : 'glasses') : 'times'}`

const isDark = () => {
  const picked = document.documentElement.dataset.theme
  return picked ? picked === 'dark' : Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
}

/**
 * `count` is how many are done. `from` is how many there were before the tap that opened this,
 * so that one is poured in too. `onAdd(n)` takes 1 or 2, or -1 or -2 to take them back.
 */
export function Drink({ habit, count, from, today, onAdd, onEdit, onDone }) {
  const canvas = useRef()
  const water = useRef(null)
  const shown = useRef(from)
  const poured = useRef(count > from ? [count - from] : []) // what each tap here added, so Undo takes back a whole bottle
  const [flat, setFlat] = useState(false)
  const { times } = habit
  const full = count >= times
  const finished = full && from < times // finished here and now, so the plant is waiting for it

  useEffect(() => {
    water.current = createWater(canvas.current, { level: from / times, colours: isDark() ? DARK : LIGHT })
    if (!water.current) { setFlat(true); return undefined }
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const repaint = () => water.current.paint(isDark() ? DARK : LIGHT)
    media?.addEventListener?.('change', repaint)
    return () => { media?.removeEventListener?.('change', repaint); water.current.stop() }
  }, [])
  useEffect(() => {
    // The first pour waits until the sheet has come up.
    const t = setTimeout(() => {
      water.current?.to(count / times, { pour: count > shown.current })
      shown.current = count
    }, count !== from && shown.current === from ? 420 : 0)
    return () => clearTimeout(t)
  }, [count, times])

  const add = (glasses) => { poured.current.push(Math.min(glasses, times - count)); onAdd(glasses) }
  const undo = () => onAdd(-Math.min(count, poured.current.pop() ?? 1))
  const left = times - count
  return html`
    <div class="drink">
      <canvas class="tide" ref=${canvas} aria-hidden="true" />
      ${flat && html`<i class="tide flat" style=${{ '--level': `${heightAt(count / times) * 100}%` }} />`}
      <div class="drink-text" role="status">
        <p class="drink-count"><strong><${Num} value=${count} /></strong><span>of ${times}<br />${times === 1 ? 'glass' : 'glasses'}</span></p>
        <p>${full ? (finished ? 'That’s all of it. Now the plant gets a drink.' : 'That’s all of it.') : count ? `${left} more ${today ? 'today' : 'that day'}` : 'A glass at a time'}</p>
      </div>
      <div class="drink-foot">
        ${full
          ? html`<button type="button" class="btn" onClick=${onDone}>${finished ? 'Water the plant' : 'Close'}</button>`
          : html`<div class="pills">
              <button type="button" class="btn" onClick=${() => add(1)}><${Icon} name="plus" size=${20} width=${2.2} />Glass</button>
              ${times > BOTTLE && html`<button type="button" class="btn" onClick=${() => add(BOTTLE)}><${Icon} name="plus" size=${20} width=${2.2} />Bottle<small>${BOTTLE} glasses</small></button>`}
            </div>`}
        <div class="drink-more">
          <button type="button" class="pill" disabled=${!count} onClick=${undo}><${Icon} name="undo" size=${18} width=${2} />Undo</button>
          <button type="button" class="pill" onClick=${onEdit}>${times === 1 ? 'Count more glasses' : 'Edit'}</button>
        </div>
      </div>
    </div>`
}
