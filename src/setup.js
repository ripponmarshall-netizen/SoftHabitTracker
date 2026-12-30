import { html, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { HABIT_ICONS, Icon } from './icons.js'
import { isWater } from './drink.js'
import { Fold, useSide } from './motion.js'
import { Scene } from './scene.js'
import { Mark } from './today.js'
import { Segmented, Stepper } from './ui.js'

const IDEAS = [
  ['Make the bed', 'bed', 'blue', 'morning'],
  ['Go outside', 'walk', 'sage', 'morning'],
  ['Stretch', 'heart', 'coral', 'morning'],
  ['Read 10 pages', 'book', 'plum', 'any'],
  ['Drink water', 'drop', 'blue', 'any', 6],
  ['Call someone', 'chat', 'butter', 'any'],
  ['Tidy for 10 minutes', 'home', 'coral', 'evening'],
  ['Phone away early', 'phone', 'sage', 'evening'],
  ['Write a few lines', 'pen', 'butter', 'evening'],
  ['Asleep on time', 'moon', 'plum', 'evening'],
].map(([name, icon, colour, when, times = 1]) => ({ name, icon, colour, when, times, days: S.EVERY_DAY }))

export const Length = ({ value, min = S.MIN_DAYS, onChange }) => html`
  <div class="length">
    <p class="big"><b>${value}</b> days</p>
    <input type="range" class="range" min=${min} max=${S.MAX_DAYS} step="5" value=${value} aria-label="How many days" style=${{ '--p': `${S.MAX_DAYS === min ? 100 : ((value - min) / (S.MAX_DAYS - min)) * 100}%` }}
      onInput=${(e) => onChange(Number(e.currentTarget.value))} />
    <p class="range-ends"><span>${min}</span><span>${S.MAX_DAYS}</span></p>
  </div>`

export const Levels = ({ value, onChange }) => html`
  <div class="card levels" role="radiogroup" aria-label="How to track">
    ${Object.entries(S.LEVELS).map(([key, l]) => html`
      <button type="button" key=${key} role="radio" aria-checked=${key === value} class="level" onClick=${() => onChange(key)}>
        <span class="level-mark"><${Mark} /></span>
        <span><b>${l.name}</b><small>${l.line}</small></span>
      </button>`)}
  </div>`

export const blank = () => ({ name: '', icon: 'leaf', colour: 'sage', when: 'any', times: 1, days: S.EVERY_DAY })

/** Name, picture, colour, how often, time and days for one habit. */
export function HabitForm({ habit, action, onSave, onRemove }) {
  const [h, set] = useState(habit)
  const put = (change) => set({ ...h, ...change })
  const ok = h.name.trim() && h.days.length > 0
  const save = (e) => { e.preventDefault(); if (ok) onSave({ ...h, name: h.name.trim() }) }
  return html`
    <form class="form" onSubmit=${save}>
      <label class="field"><span>Name</span><input type="text" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Something small" value=${h.name} onInput=${(e) => put({ name: e.currentTarget.value })} /></label>
      <div class="field"><span>Picture</span>
        <div class="icons" role="radiogroup" aria-label="Picture">
          ${HABIT_ICONS.map(([key, name]) => html`<button type="button" key=${key} role="radio" aria-checked=${key === h.icon} aria-label=${name} style=${{ '--c': `var(--${h.colour})` }} onClick=${() => put({ icon: key })}><${Icon} name=${key} /></button>`)}
        </div>
      </div>
      <div class="field"><span>Colour</span>
        <div class="swatches" role="radiogroup" aria-label="Colour">
          ${S.COLOURS.map((c) => html`<button type="button" key=${c} role="radio" aria-checked=${c === h.colour} aria-label=${c} style=${{ '--c': `var(--${c})` }} onClick=${() => put({ colour: c })} />`)}
        </div>
      </div>
      <div class="field row"><span>${isWater({ ...h, times: 2 }) ? 'Glasses a day' : 'Times a day'}</span><${Stepper} label="Times a day" value=${h.times} min=${1} max=${S.MAX_TIMES} onChange=${(times) => put({ times })} /></div>
      <div class="field"><span>When</span><${Segmented} label="When" value=${h.when} options=${S.TIMES} onChange=${(when) => put({ when })} /></div>
      <div class="field"><span>Days</span>
        <div class="weekdays">
          ${[['M', 1], ['T', 2], ['W', 3], ['T', 4], ['F', 5], ['S', 6], ['S', 0]].map(([letter, d]) => html`
            <button type="button" key=${d} aria-pressed=${h.days.includes(d)} aria-label=${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d]}
              onClick=${() => put({ days: h.days.includes(d) ? h.days.filter((x) => x !== d) : [...h.days, d].sort() })}>${letter}</button>`)}
        </div>
      </div>
      <button type="submit" class="btn" disabled=${!ok}>${action}</button>
      ${onRemove && html`<button type="button" class="btn quiet" onClick=${onRemove}>Take it off the list</button>`}
    </form>`
}

/** Three short questions, then a seedling. */
export function Setup({ onDone, onRestore, onAccount }) {
  const [step, setStep] = useState(0)
  const [days, setDays] = useState(30)
  const [level, setLevel] = useState('soft')
  const [picked, setPicked] = useState([])
  const [own, setOwn] = useState('')
  const has = (name) => picked.some((h) => h.name === name)
  const toggle = (h) => setPicked(has(h.name) ? picked.filter((x) => x.name !== h.name) : [...picked, h])
  const addOwn = (e) => {
    e.preventDefault()
    const name = own.trim()
    if (name && !has(name)) setPicked([...picked, { ...blank(), name, colour: S.COLOURS[picked.length % S.COLOURS.length] }])
    setOwn('')
  }
  const water = picked.find((h) => isWater(h))
  const side = useSide(step)
  const next = () => { setStep(step + 1); window.scrollTo?.(0, 0) }
  return html`
    <main class="setup" key=${step} data-from=${side}>
      <header class="setup-top">
        ${step ? html`<button type="button" class="round" aria-label="Back" onClick=${() => setStep(step - 1)}><${Icon} name="back" /></button>` : html`<span class="hand">Soft Habits</span>`}
        <span class="dots" role="img" aria-label=${`Step ${step + 1} of 3`}>${[0, 1, 2].map((i) => html`<i key=${i} class=${i === step ? 'on' : ''} />`)}</span>
      </header>
      ${step === 0 && html`
        <h1>How long is your streak?</h1>
        <p class="lead">A seedling grows with every full day. A surprise flower opens on it every seven.</p>
        <div class="setup-plant"><${Scene} small g=${0} label="A seedling in a pot" /></div>
        <${Length} value=${days} onChange=${setDays} />
        <p class="note">That’s ${Math.floor(days / S.BLOOM_EVERY)} flowers, out of 30 to collect.</p>
        <div class="setup-foot">
          <button type="button" class="btn" onClick=${next}>Next</button>
          <div class="pair">
            ${onAccount && html`<button type="button" class="btn quiet" onClick=${onAccount}>I have an account</button>`}
            <button type="button" class="btn quiet" onClick=${onRestore}>I have a backup</button>
          </div>
        </div>`}
      ${step === 1 && html`
        <h1>How do you want to track?</h1>
        <p class="lead">This decides what counts as a full day, and what a missed one does. You can change it later.</p>
        <${Levels} value=${level} onChange=${setLevel} />
        <div class="setup-foot"><button type="button" class="btn" onClick=${next}>Next</button></div>`}
      ${step === 2 && html`
        <h1>What do you want to do each day?</h1>
        <p class="lead">${level === 'hard' ? 'On hard you’ll need all of these every day, so start small.' : 'Start with a few. You can change them any time.'}</p>
        <div class="ideas">
          ${[...IDEAS, ...picked.filter((p) => !IDEAS.some((i) => i.name === p.name))].map((h) => html`
            <button type="button" key=${h.name} aria-pressed=${has(h.name)} style=${{ '--c': `var(--${h.colour})` }} onClick=${() => toggle(h)}><${Icon} name=${h.icon} size=${20} />${h.name}</button>`)}
        </div>
        <${Fold} show=${Boolean(water)}>${water && html`<div class="card glasses"><span>Glasses of water a day</span><${Stepper} label="Glasses of water a day" value=${water.times} min=${1} max=${S.MAX_TIMES} onChange=${(times) => setPicked(picked.map((h) => (h === water ? { ...h, times } : h)))} /></div>`}<//>
        <form class="own" onSubmit=${addOwn}>
          <input type="text" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Add your own" aria-label="Add your own" value=${own} onInput=${(e) => setOwn(e.currentTarget.value)} />
          <button type="submit" class="round solid" aria-label="Add" disabled=${!own.trim()}><${Icon} name="plus" width=${2} /></button>
        </form>
        <div class="setup-foot"><button type="button" class="btn" disabled=${!picked.length} onClick=${() => onDone({ days, level, habits: picked })}>${picked.length ? `Plant it with ${picked.length} habit${picked.length === 1 ? '' : 's'}` : 'Pick at least one'}</button></div>`}
    </main>`
}
