import { html, useEffect, useMemo, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { STAGES, plantMarkup, stageAt } from './plant.js'
import { Icon } from './icons.js'
import { reduced, Scene } from './scene.js'
import { dayLine } from './today.js'

const shortDay = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The second page: the plant fills the screen, the numbers are under it. */
export function Garden({ state, today, onSeen, onNext, onPreview }) {
  const g = S.growth(state)
  const seen = Math.min(state.seen, g)
  const earned = S.dayGrowth(state, today)
  // Growth since the last look is watered in while the person watches.
  const [first] = useState({ seen, pour: g > seen + 1e-9 ? { key: 'open', food: earned >= 1 } : null })
  const [up, setUp] = useState(null)
  const [ahead, setAhead] = useState(null)
  const numbers = useRef()
  const settle = () => {
    if (ahead !== null) return
    if (first.pour && stageAt(g) > stageAt(first.seen)) setUp(STAGES[stageAt(g)][1])
    Object.assign(first, { seen: g, pour: null })
    if (state.seen !== g) onSeen(g)
  }
  useEffect(() => {
    if (!up) return undefined
    const t = setTimeout(() => setUp(null), 4200)
    return () => clearTimeout(t)
  }, [up])
  useEffect(() => { onPreview(ahead !== null) }, [ahead !== null])

  if (ahead !== null) return html`<${Ahead} at=${ahead} mine=${g} bloom=${state.plan.bloom} onMove=${setAhead} onBack=${() => setAhead(null)} />`

  const grown = S.grownDays(state)
  const full = g >= 1
  return html`
    <main class="garden">
      <section class="stage" aria-label="Your plant">
        <${Scene} g=${g} from=${first.pour ? first.seen : undefined} water=${earned} food=${earned >= 1 ? 1 : 0} bloom=${state.plan.bloom} pour=${first.pour} room=${full ? 18 : 0} onSettled=${settle}
          label=${`Your plant. ${STAGES[stageAt(g)][1]}, ${Math.floor(g * 100)}% grown.`} />
        ${full && html`<${Petals} bloom=${state.plan.bloom} />`}
        <header class="stage-head">
          <div>
            <h1>${STAGES[stageAt(g)][1]}</h1>
            <p class="hand">${full ? `${state.plan.days} full days, all grown` : `${Math.floor(g * 100)}% grown`}</p>
          </div>
          <button type="button" class="round" aria-label="Look ahead at later stages" onClick=${() => setAhead(Math.max(g, 0))}><${Icon} name="eye" /></button>
        </header>
        <div class="stage-foot">
          ${full
            ? html`<button type="button" class="btn" onClick=${onNext}>Start another plant</button>`
            : html`<p class="pill" role="status">${up ? html`<b>New stage: ${up.toLowerCase()}</b>` : dayLine(state, today, today)}</p>`}
          <button type="button" class="more" onClick=${() => numbers.current.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' })}>Your numbers<${Icon} name="down" size=${18} width=${2} /></button>
        </div>
      </section>
      <section class="numbers" ref=${numbers} aria-label="Your numbers">
        <${Numbers} state=${state} today=${today} grown=${grown} />
      </section>
    </main>`
}

/** A look at later stages. It has its own number and never touches the real plant. */
function Ahead({ at, mine, bloom, onMove, onBack }) {
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return undefined
    let frame = 0
    const t0 = performance.now()
    const step = (t) => {
      const v = Math.min(1, (t - t0) / 9000)
      onMove(v)
      if (v < 1) frame = requestAnimationFrame(step)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  return html`
    <main class="garden">
      <section class="stage ahead" aria-label="A look ahead">
        <${Scene} g=${at} water=${0.6} food=${1} bloom=${bloom} instant still room=${56} label=${`A preview. ${STAGES[stageAt(at)][1]}, ${Math.round(at * 100)}% grown.`} />
        <header class="stage-head">
          <div>
            <h1>${STAGES[stageAt(at)][1]}</h1>
            <p class="hand">A look ahead</p>
          </div>
          <button type="button" class="round" aria-label="Back to my plant" onClick=${onBack}><${Icon} name="close" /></button>
        </header>
        <div class="ahead-panel">
          <p>Only a preview. Your own plant is still ${Math.floor(mine * 100)}% grown.</p>
          <div class="ahead-row">
            <button type="button" class="round solid" aria-label="Watch it grow" disabled=${playing} onClick=${() => setPlaying(true)}><${Icon} name="play" solid /></button>
            <input type="range" class="range" min="0" max="100" step="1" value=${Math.round(at * 100)} aria-label="How grown" style=${{ '--p': `${at * 100}%` }}
              onInput=${(e) => { setPlaying(false); onMove(Number(e.currentTarget.value) / 100) }} />
            <span class="ahead-num">${Math.round(at * 100)}%</span>
          </div>
          <button type="button" class="btn quiet" onClick=${onBack}>Back to my plant</button>
        </div>
      </section>
    </main>`
}

const Petals = ({ bloom }) => html`<div class="petals" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => html`<i key=${i} style=${{ '--i': i, '--x': `${(i * 37) % 100}%`, background: `var(--f-${bloom})` }} />`)}</div>`

// ---------------------------------------------------------------- the numbers

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

function Numbers({ state, today, grown }) {
  const n = useMemo(() => S.numbers(state, today), [state, today])
  const [picked, setPicked] = useState(null)
  const togo = S.daysToGo(state)
  const cell = n.list.find((d) => d.iso === picked) || n.list[n.list.length - 1]
  const lead = (S.parseDay(state.plan.start).getDay() + 6) % 7
  const known = n.week.filter((d) => d.share !== null)
  const best = known.length > 2 ? known.reduce((a, b) => (b.share > a.share ? b : a)) : null
  return html`
    <h2 class="numbers-title">Your numbers</h2>
    <div class="tiles">
      <div><b>${Math.floor(grown + 1e-6)}<small> of ${state.plan.days}</small></b><span>days grown</span></div>
      <div><b>${n.ticks}</b><span>${n.ticks === 1 ? 'habit' : 'habits'} done</span></div>
      <div><b>${togo}</b><span>${togo === 1 ? 'day' : 'days'} to bloom</span></div>
    </div>

    <h3>Every day so far</h3>
    <p class="note" role="status">${cell.iso === today ? 'Today' : shortDay(cell.iso)}: ${cell.done ? `${cell.done} of ${cell.asked} done` : cell.asked ? (cell.iso === today ? 'nothing yet' : 'the plant rested') : 'nothing on the list'}</p>
    <div class="cells">
      ${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<span class="cell-head" key=${`h${d}`}>${DAY_NAMES[d][0]}</span>`)}
      ${lead > 0 && html`<span style=${{ gridColumn: `span ${lead}` }} />`}
      ${n.list.map((d) => html`
        <button type="button" key=${d.iso} class=${`cell${d.growth > 0.5 ? ' deep' : ''}`} aria-pressed=${d.iso === cell.iso} style=${{ '--p': `${d.growth ? 18 + d.growth * 82 : 0}%` }}
          aria-label=${`${shortDay(d.iso)}: ${d.done} of ${d.asked} done`} onClick=${() => setPicked(d.iso)}>${S.parseDay(d.iso).getDate()}</button>`)}
    </div>

    <h3>Each habit</h3>
    <ul class="bars">
      ${n.habits.map(({ habit, done, of }) => html`
        <li key=${habit.id}><span>${habit.name}</span><b>${of ? `${done} of ${plural(of, 'day')}` : 'Just added'}</b><i class="track"><i style=${{ width: `${of ? (done / of) * 100 : 0}%` }} /></i></li>`)}
    </ul>

    <h3>Through the week</h3>
    <p class="note">${best && best.share > 0 ? `${FULL_NAMES[best.wd]} go best so far.` : 'This fills in after a few days.'}</p>
    <div class="cols">
      ${n.week.map((d) => html`
        <div key=${d.wd}><span class="col-num">${d.share === null ? '' : `${Math.round(d.share * 100)}%`}</span><i class="col"><i style=${{ height: `${(d.share || 0) * 100}%` }} /></i><span>${DAY_NAMES[d.wd]}</span></div>`)}
    </div>

    ${state.shelf.length > 0 && html`
      <h3>Plants you’ve grown</h3>
      <ul class="shelf">
        ${state.shelf.map((p, i) => html`
          <li key=${i}><svg viewBox="-110 -400 220 512" role="img" aria-label="A plant in full bloom" dangerouslySetInnerHTML=${{ __html: plantMarkup(1, { bloom: p.bloom }) }} /><span>${p.days} days</span><small>${shortDay(p.to)}</small></li>`)}
      </ul>`}`
}
