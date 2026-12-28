import { html, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { BLOOMS } from './plant.js'
import { HABIT_ICONS, Icon } from './icons.js'
import { Scene } from './scene.js'
import { Segmented } from './ui.js'

const IDEAS = [
  ['Make the bed', 'bed', 'blue', 'morning'],
  ['Go outside', 'walk', 'sage', 'morning'],
  ['Stretch', 'heart', 'coral', 'morning'],
  ['Read 10 pages', 'book', 'plum', 'any'],
  ['Drink water', 'drop', 'blue', 'any'],
  ['Call someone', 'chat', 'butter', 'any'],
  ['Tidy for 10 minutes', 'home', 'coral', 'evening'],
  ['Phone away early', 'phone', 'sage', 'evening'],
  ['Write a few lines', 'pen', 'butter', 'evening'],
  ['Asleep on time', 'moon', 'plum', 'evening'],
].map(([name, icon, colour, when]) => ({ name, icon, colour, when, days: S.EVERY_DAY }))
const BLOOM_NAMES = { coral: 'Coral', butter: 'Butter', blue: 'Blue', plum: 'Plum' }

export const Length = ({ value, min = S.MIN_DAYS, onChange }) => html`
  <div class="length">
    <p class="big"><b>${value}</b> days</p>
    <input type="range" class="range" min=${min} max=${S.MAX_DAYS} step="5" value=${value} aria-label="How many days" style=${{ '--p': `${S.MAX_DAYS === min ? 100 : ((value - min) / (S.MAX_DAYS - min)) * 100}%` }}
      onInput=${(e) => onChange(Number(e.currentTarget.value))} />
    <p class="range-ends"><span>${min}</span><span>${S.MAX_DAYS}</span></p>
  </div>`

export const Levels = ({ value, onChange }) => html`
  <div class="levels" role="radiogroup" aria-label="How to track">
    ${Object.entries(S.LEVELS).map(([key, l]) => html`
      <button type="button" key=${key} role="radio" aria-checked=${key === value} class="level" onClick=${() => onChange(key)}>
        <span class="level-mark">${key === value && html`<${Icon} name="check" size=${16} width=${3} />`}</span>
        <span><b>${l.name}</b><small>${l.line}</small></span>
      </button>`)}
  </div>`

export const Blooms = ({ value, onChange }) => html`
  <div class="swatches" role="radiogroup" aria-label="Flower colour">
    ${BLOOMS.map((b) => html`<button type="button" key=${b} role="radio" aria-checked=${b === value} aria-label=${BLOOM_NAMES[b]} style=${{ '--c': `var(--f-${b})` }} onClick=${() => onChange(b)} />`)}
  </div>`

export const blank = () => ({ name: '', icon: 'leaf', colour: 'sage', when: 'any', days: S.EVERY_DAY })

/** Name, picture, colour, time and days for one habit. */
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
export function Setup({ onDone, onRestore }) {
  const [step, setStep] = useState(0)
  const [days, setDays] = useState(30)
  const [bloom, setBloom] = useState('coral')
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
  const next = () => { setStep(step + 1); window.scrollTo?.(0, 0) }
  return html`
    <main class="setup" key=${step}>
      <p class="hand">${step ? html`<button type="button" class="link" onClick=${() => setStep(step - 1)}>Back</button>` : 'Soft Habits'}<span>${step + 1} of 3</span></p>
      ${step === 0 && html`
        <h1>How long will it grow?</h1>
        <p class="lead">Your plant starts as a seedling and takes this many full days to bloom.</p>
        <div class="setup-plant"><${Scene} small g=${0} bloom=${bloom} label="A seedling in a pot" /></div>
        <${Length} value=${days} onChange=${setDays} />
        <div class="field row"><span>Flower colour</span><${Blooms} value=${bloom} onChange=${setBloom} /></div>
        <button type="button" class="btn" onClick=${next}>Next</button>
        <button type="button" class="btn quiet" onClick=${onRestore}>I have a backup</button>`}
      ${step === 1 && html`
        <h1>How do you want to track?</h1>
        <p class="lead">Every habit you tick waters the plant a little, whichever you choose.</p>
        <${Levels} value=${level} onChange=${setLevel} />
        <p class="lead">Miss a day and the plant waits for you. It never shrinks or wilts, so the finish just moves.</p>
        <button type="button" class="btn" onClick=${next}>Next</button>`}
      ${step === 2 && html`
        <h1>What do you want to do each day?</h1>
        <p class="lead">Start with a few. You can change them any time.</p>
        <div class="ideas">
          ${[...IDEAS, ...picked.filter((p) => !IDEAS.some((i) => i.name === p.name))].map((h) => html`
            <button type="button" key=${h.name} aria-pressed=${has(h.name)} style=${{ '--c': `var(--${h.colour})` }} onClick=${() => toggle(h)}><${Icon} name=${h.icon} size=${20} />${h.name}</button>`)}
        </div>
        <form class="own" onSubmit=${addOwn}>
          <input type="text" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Add your own" aria-label="Add your own" value=${own} onInput=${(e) => setOwn(e.currentTarget.value)} />
          <button type="submit" class="round solid" aria-label="Add" disabled=${!own.trim()}><${Icon} name="plus" width=${2} /></button>
        </form>
        <button type="button" class="btn" disabled=${!picked.length} onClick=${() => onDone({ days, level, bloom, habits: picked })}>${picked.length ? `Plant it with ${picked.length} habit${picked.length === 1 ? '' : 's'}` : 'Pick at least one'}</button>`}
    </main>`
}
