import { html, useEffect, useMemo, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { FLOWER_IDS } from './flowers.js'
import { STAGES, stageAt } from './plant.js'
import { Icon } from './icons.js'
import { Album } from './album.js'
import { useSide, Words } from './motion.js'
import { reduced, Scene } from './scene.js'
import { dayLine } from './today.js'
import { Segmented } from './ui.js'

const shortDay = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The streak as a line from the first day to the last, with a dot for every flower. */
function Track({ state }) {
  const { days: total } = state.plan
  const now = S.grownDays(state)
  const dots = Array.from({ length: Math.floor(total / S.BLOOM_EVERY) }, (_, i) => (i + 1) * S.BLOOM_EVERY)
  return html`
    <div class="track-line" role="img" aria-label=${`${S.wholeDays(state)} of ${total} days`}>
      <i style=${{ width: `${(now / total) * 100}%` }} />
      ${dots.map((d) => html`<span key=${d} class=${now >= d - 1e-6 ? 'on' : ''} style=${{ left: `${(d / total) * 100}%` }} />`)}
    </div>`
}

/** The second page: the plant fills the screen; flowers and numbers are under it. */
export function Garden({ state, today, onSeen, onNext, onPreview }) {
  const { g } = S.streak(state)
  const flowers = S.onPlant(state)
  const earned = S.dayGrowth(state, today)
  // Growth since the last look is watered in while the person watches.
  const [first] = useState(() => {
    const seen = Math.min(state.seen, g)
    return { seen, flowers: flowers.filter((f) => f.seen).length, pour: g > seen + 1e-9 ? { key: 'open', food: earned >= 1 } : null }
  })
  const [up, setUp] = useState(null)
  const [ahead, setAhead] = useState(null)
  const [view, setView] = useState('flowers')
  const below = useRef()
  const side = useSide(view === 'numbers' ? 1 : 0)
  const settle = () => {
    if (first.pour && stageAt(g) > stageAt(first.seen)) setUp(STAGES[stageAt(g)][1])
    Object.assign(first, { seen: g, flowers: flowers.length, pour: null })
    onSeen(g)
  }
  useEffect(() => {
    if (!up) return undefined
    const t = setTimeout(() => setUp(null), 4200)
    return () => clearTimeout(t)
  }, [up])
  useEffect(() => { onPreview(ahead !== null) }, [ahead !== null])

  if (ahead !== null) return html`<${Ahead} at=${ahead} days=${state.plan.days} mine=${S.wholeDays(state)} onMove=${setAhead} onBack=${() => setAhead(null)} />`

  const streak = S.wholeDays(state)
  const wait = S.daysToFlower(state)
  const full = g >= 1
  return html`
    <main class="garden">
      <section class="stage" aria-label="Your plant">
        <${Scene} g=${g} from=${first.pour ? { g: first.seen, flowers: first.flowers } : undefined} water=${earned} food=${earned >= 1 ? 1 : 0} bud=${S.budNow(state)} flowers=${flowers} pour=${first.pour} room=${full ? 40 : 0} onSettled=${settle}
          label=${`Your plant. ${plural(streak, 'day')} streak, ${plural(flowers.length, 'flower')}.`} />
        <header class="stage-head">
          <div class="streak">
            <h1><strong>${streak}</strong><span>day<br />streak</span></h1>
            <p>${STAGES[stageAt(g)][1]}</p>
          </div>
          <button type="button" class="round" aria-label="Look ahead at later stages" onClick=${() => setAhead(Math.max(g, 0))}><${Icon} name="eye" /></button>
        </header>
        <div class="stage-foot">
          <div class="card stage-card">
            <${Track} state=${state} />
            <p class="stage-ends"><span>${full ? 'Every day done' : `Day ${streak} of ${state.plan.days}`}</span><span>${full ? plural(flowers.length, 'flower') : wait === null ? `${plural(S.daysToGo(state), 'day')} to go` : `Flower in ${plural(wait, 'day')}`}</span></p>
            ${full ? html`<button type="button" class="btn" onClick=${onNext}>Start another plant</button>` : html`<p class="stage-line" role="status"><${Words}>${up ? `New stage: ${up.toLowerCase()}` : dayLine(state, today, today)}<//></p>`}
          </div>
        </div>
      </section>
      <section class="below" ref=${below} aria-label="Flowers and numbers">
        <button type="button" class="grip" aria-label="Show flowers and numbers" onClick=${() => below.current.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' })}><${Icon} name="down" size=${20} width=${2} /></button>
        <${Segmented} label="Show" value=${view} options=${[['flowers', 'Flowers'], ['numbers', 'Numbers']]} onChange=${setView} />
        <div class="view" key=${view} data-from=${side}>${view === 'flowers' ? html`<${Album} state=${state} />` : html`<${Numbers} state=${state} today=${today} />`}</div>
      </section>
    </main>`
}

/** A look at later stages. It has its own numbers and never touches the real plant. */
function Ahead({ at, days, mine, onMove, onBack }) {
  const [playing, setPlaying] = useState(false)
  // Any flowers will do here. The real ones stay a surprise.
  const sample = useMemo(() => {
    const ids = [...FLOWER_IDS].sort(() => Math.random() - 0.5)
    return Array.from({ length: Math.floor(days / S.BLOOM_EVERY) }, (_, i) => ({ id: ids[i % ids.length], g: ((i + 1) * S.BLOOM_EVERY) / days }))
  }, [days])
  useEffect(() => {
    if (!playing) return undefined
    let frame = 0
    let t0 // a frame's own time can be earlier than the tap that asked for it
    const step = (t) => {
      t0 ??= t
      const v = Math.min(1, (t - t0) / 10000)
      onMove(v)
      if (v < 1) frame = requestAnimationFrame(step)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  const day = Math.round(at * days)
  const open = sample.filter((f) => at >= f.g - 1e-6)
  const toNext = (Math.floor((at * days + 1e-6) / S.BLOOM_EVERY) + 1) * S.BLOOM_EVERY - at * days
  return html`
    <main class="garden">
      <section class="stage" aria-label="A look ahead">
        <${Scene} g=${at} water=${0.6} food=${1} flowers=${open} bud=${open.length < sample.length ? Math.max(0, 1 - toNext / 3) : 0} instant room=${34} label=${`A preview of day ${day}. ${STAGES[stageAt(at)][1]}.`} />
        <header class="stage-head">
          <div class="streak"><h1><strong>${day}</strong><span>day<br />streak</span></h1><p>${STAGES[stageAt(at)][1]}</p></div>
          <button type="button" class="round" aria-label="Back to my plant" onClick=${onBack}><${Icon} name="close" /></button>
        </header>
        <div class="stage-foot low">
          <div class="card stage-card">
            <p class="ahead-note"><b>Only a preview.</b> Your own streak is still ${plural(mine, 'day')}, and your flowers will be different.</p>
            <div class="ahead-row">
              <button type="button" class="round solid" aria-label="Watch it grow" disabled=${playing} onClick=${() => setPlaying(true)}><${Icon} name="play" solid /></button>
              <input type="range" class="range" min="0" max=${days} step="1" value=${day} aria-label="Day" style=${{ '--p': `${at * 100}%` }}
                onInput=${(e) => { setPlaying(false); onMove(Number(e.currentTarget.value) / days) }} />
            </div>
            <button type="button" class="btn quiet" onClick=${onBack}>Back to my plant</button>
          </div>
        </div>
      </section>
    </main>`
}

// ---------------------------------------------------------------- the numbers

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

function Numbers({ state, today }) {
  const n = useMemo(() => S.numbers(state, today), [state, today])
  const [picked, setPicked] = useState(null)
  const cell = n.list.find((d) => d.iso === picked) || n.list[n.list.length - 1]
  const lead = (S.parseDay(state.plan.start).getDay() + 6) % 7
  const known = n.week.filter((d) => d.share !== null)
  const best = known.length > 2 ? known.reduce((a, b) => (b.share > a.share ? b : a)) : null
  return html`
    <div class="tiles">
      <div class="card"><b>${S.wholeDays(state)}</b><span>day streak</span></div>
      <div class="card"><b>${n.ticks}</b><span>${n.ticks === 1 ? 'habit' : 'habits'} done</span></div>
      <div class="card"><b>${S.daysToGo(state)}</b><span>days to go</span></div>
    </div>

    <h3>Every day so far</h3>
    <p class="note" role="status">${cell.iso === today ? 'Today' : shortDay(cell.iso)}: ${cell.done ? `${cell.done} of ${cell.asked} done` : cell.paused ? 'paused' : cell.asked ? (cell.iso === today ? 'nothing yet' : 'the plant rested') : 'nothing on the list'}</p>
    <div class="card cells">
      ${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<span class="cell-head" key=${`h${d}`}>${DAY_NAMES[d][0]}</span>`)}
      ${lead > 0 && html`<span style=${{ gridColumn: `span ${lead}` }} />`}
      ${n.list.map((d) => html`
        <button type="button" key=${d.iso} class=${`cell${d.growth > 0.5 ? ' deep' : ''}${d.paused && !d.done ? ' rest' : ''}`} aria-pressed=${d.iso === cell.iso} style=${{ '--p': `${d.growth ? 18 + d.growth * 82 : 0}%` }}
          aria-label=${`${shortDay(d.iso)}: ${d.paused && !d.done ? 'paused' : `${d.done} of ${d.asked} done`}`} onClick=${() => setPicked(d.iso)}>${S.parseDay(d.iso).getDate()}</button>`)}
    </div>

    <h3>Each habit</h3>
    <ul class="card bars">
      ${n.habits.map(({ habit, done, of }) => html`
        <li key=${habit.id}><span>${habit.name}</span><b>${of ? `${done} of ${plural(of, 'day')}` : 'Just added'}</b><i class="bar"><i style=${{ width: `${of ? (done / of) * 100 : 0}%` }} /></i></li>`)}
    </ul>

    <h3>Through the week</h3>
    <p class="note">${best && best.share > 0 ? `${FULL_NAMES[best.wd]} go best so far.` : 'This fills in after a few days.'}</p>
    <div class="card cols">
      ${n.week.map((d) => html`
        <div key=${d.wd}><span class="col-num">${d.share === null ? '' : `${Math.round(d.share * 100)}%`}</span><i class="col"><i style=${{ height: `${(d.share || 0) * 100}%` }} /></i><span>${DAY_NAMES[d.wd]}</span></div>`)}
    </div>`
}
