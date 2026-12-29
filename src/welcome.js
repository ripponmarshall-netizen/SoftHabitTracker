import { html, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { Garden } from './garden.js'
import { Icon } from './icons.js'
import { useSide } from './motion.js'
import { Today } from './today.js'

// The pictures here are the app's own pages, drawn small with a made-up plant, so they
// always match the app and the phone's light or dark setting.

const HABITS = [['Make the bed', 'bed', 'blue', 'morning'], ['Go outside', 'walk', 'sage', 'morning'], ['Read 10 pages', 'book', 'plum', 'any'], ['Write a few lines', 'pen', 'butter', 'evening']]
  .map(([name, icon, colour, when]) => ({ name, icon, colour, when, days: S.EVERY_DAY }))
const FOUND = ['rose', 'pansy', 'daffodil', 'hibiscus', 'peony', 'sunflower', 'lignum', 'orchid', 'dahlia']

/** A made-up plant with `full` full days behind it and `ticks` habits done today. */
export function sample(today, { days = 30, full, ticks }) {
  const from = S.addDays(today, -full)
  let s = S.start({ days, level: 'soft', habits: HABITS }, from)
  const past = {}
  for (let i = 0; i < full; i++) past[S.addDays(from, i)] = { done: ['h1', 'h2'], goal: 2, over: true }
  s = { ...s, days: past, got: FOUND.slice(0, Math.floor(full / S.BLOOM_EVERY)).map((id, i) => ({ id, on: S.addDays(from, (i + 1) * S.BLOOM_EVERY - 1), g: ((i + 1) * S.BLOOM_EVERY) / days, plant: from, seen: true })) }
  s = { ...s, seen: S.growth(s), plan: { ...s.plan, next: FOUND[s.got.length] || null } }
  for (let i = 1; i <= ticks; i++) s = S.setTick(s, today, `h${i}`, true, today)
  return s
}
const nothing = () => {}

/** Today, where one habit gets ticked and the plant is watered. */
function TickOne({ today }) {
  const [state, setState] = useState(() => sample(today, { full: 17, ticks: 1 }))
  const [pour, setPour] = useState(null)
  useEffect(() => {
    const t = setTimeout(() => { setState((s) => S.setTick(s, today, 'h2', true, today)); setPour({ key: 'tour', food: true }) }, 1300)
    return () => clearTimeout(t)
  }, [])
  return html`<${Today} state=${state} today=${today} day=${today} pour=${pour} onDay=${nothing} onTick=${nothing} onAdd=${nothing} onEdit=${nothing} onSettings=${nothing} onPlant=${nothing} onTold=${nothing} />`
}

/** The plant page as it is opened: watered, then the third flower opens. */
function Grow({ today }) {
  const state = useMemo(() => sample(today, { full: 20, ticks: 2 }), [])
  return html`<${Garden} state=${state} today=${today} onSeen=${nothing} onNext=${nothing} onPreview=${nothing} />`
}

/** The same page, scrolled down to the collection. */
function Collect({ today }) {
  const state = useMemo(() => sample(today, { days: 75, full: 63, ticks: 0 }), [])
  return html`<div class="phone-down"><${Garden} state=${state} today=${today} onSeen=${nothing} onNext=${nothing} onPreview=${nothing} /></div>`
}

function Phone({ from, children }) {
  const box = useRef()
  const [size, setSize] = useState(null)
  useLayoutEffect(() => {
    const measure = () => {
      const w = box.current.clientWidth
      if (w) setSize({ k: w / 390, h: box.current.clientHeight / (w / 390) })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  return html`
    <div class="phone" data-from=${from} ref=${box} aria-hidden="true" inert>
      ${size && html`<div class="phone-screen" style=${{ '--k': size.k, '--h': `${size.h}px` }}>${children}</div>`}
    </div>`
}

const STEPS = [
  ['Tick a habit, water the plant', 'Today holds your list. Do enough of it and the day counts as full.', TickOne],
  ['The plant is your streak', 'It grows with every full day. Every seven, a surprise flower opens on it.', Grow],
  ['Keep the flowers you find', 'There are 30 to collect, and they stay yours even if a streak ends.', Collect],
]

/** How the app works, in three pictures. `again` when it is opened from Settings. */
export function Welcome({ today, again = false, onDone }) {
  const [step, setStep] = useState(0)
  const from = useRef(null)
  const heading = useRef()
  const moved = useRef(false)
  const last = step === STEPS.length - 1
  const go = (to) => { if (to >= 0 && to < STEPS.length && to !== step) { moved.current = true; setStep(to) } }
  useEffect(() => {
    document.documentElement.classList.add('sheet-open')
    return () => document.documentElement.classList.remove('sheet-open')
  }, [])
  useEffect(() => { if (moved.current || again) heading.current.focus({ preventScroll: true }) }, [step])
  const [title, line, Picture] = STEPS[step]
  const side = useSide(step)
  return html`
    <main class="welcome" role=${again ? 'dialog' : undefined} aria-modal=${again ? 'true' : undefined} aria-label="How it works"
      onKeyDown=${(e) => { if (e.key === 'ArrowRight') go(step + 1); if (e.key === 'ArrowLeft') go(step - 1); if (e.key === 'Escape' && again) onDone() }}
      onTouchStart=${(e) => { from.current = [e.touches[0].clientX, e.touches[0].clientY] }}
      onTouchEnd=${(e) => {
        if (!from.current) return
        const dx = e.changedTouches[0].clientX - from.current[0]
        const dy = e.changedTouches[0].clientY - from.current[1]
        from.current = null
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) go(step + (dx < 0 ? 1 : -1))
      }}>
      <header class="setup-top">
        ${step ? html`<button type="button" class="round" aria-label="Back" onClick=${() => go(step - 1)}><${Icon} name="back" /></button>` : html`<span class="hand">Soft Habits</span>`}
        <span class="dots" role="img" aria-label=${`Picture ${step + 1} of ${STEPS.length}`}>${STEPS.map((_, i) => html`<i key=${i} class=${i === step ? 'on' : ''} />`)}</span>
        <button type="button" class="skip" onClick=${onDone}>${again ? 'Close' : 'Skip'}</button>
      </header>
      <div class="welcome-text" key=${`t${step}`} data-from=${side}>
        <h1 tabindex="-1" ref=${heading}>${title}</h1>
        <p class="lead">${line}</p>
      </div>
      <${Phone} key=${`p${step}`} from=${side}><${Picture} today=${today} /><//>
      <div class="welcome-foot"><button type="button" class="btn" onClick=${() => (last ? onDone() : go(step + 1))}>${!last ? 'Next' : again ? 'Done' : 'Plant my seedling'}</button></div>
    </main>`
}
