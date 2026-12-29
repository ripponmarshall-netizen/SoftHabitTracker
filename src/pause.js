import { html, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { Fold } from './motion.js'
import { Segmented, Stepper } from './ui.js'

export const longDate = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** Plans a pause, or changes the one that is on or still to come. */
export function PauseForm({ state, today, onSave, onEnd }) {
  const now = S.pauseAhead(state, today)
  const on = Boolean(now && now.from <= today)
  const tomorrow = S.addDays(today, 1)
  // A day that is already full has nothing left to pause.
  const [start, setStart] = useState(() => (on ? today : now ? now.from : S.dayGrowth(state, today) >= 1 ? tomorrow : today))
  const [other, setOther] = useState(() => start > tomorrow)
  const [days, setDays] = useState(() => (now ? Math.min(S.MAX_PAUSE, S.daysBetween(on ? today : now.from, now.to)) : 3))
  const from = start < today ? today : start
  return html`
    <div class="form">
      <p class="lead">For illness, travel or a rest. Your list is put away, and no day counts as missed, on hard too.</p>
      ${!on && html`<div class="field"><span>Starts</span>
        <${Segmented} label="Starts" value=${other ? 'other' : from} options=${[[today, 'Today'], [tomorrow, 'Tomorrow'], ['other', 'Later']]}
          onChange=${(v) => { setOther(v === 'other'); setStart(v === 'other' ? S.addDays(today, 2) : v) }} />
        <${Fold} show=${other}><input type="date" class="date" aria-label="First day of the pause" min=${today} max=${S.addDays(today, 180)} value=${from} onChange=${(e) => e.currentTarget.value && setStart(e.currentTarget.value)} /><//>
      </div>`}
      <div class="field row"><span>${on ? 'More days, today included' : 'Days away'}</span><${Stepper} label="Days" value=${days} min=${1} max=${S.MAX_PAUSE} onChange=${setDays} /></div>
      <p class="card back-on" role="status"><small>Back on</small><b>${longDate(S.addDays(from, days))}</b></p>
      <button type="button" class="btn" onClick=${() => onSave(S.planPause(state, from, days, today))}>${now ? 'Save' : from === today ? 'Pause from today' : 'Plan it'}</button>
      ${now && html`<button type="button" class="btn quiet" onClick=${onEnd}>${on ? 'I’m back today' : 'Cancel the pause'}</button>`}
    </div>`
}

/** What Today shows in place of the list. */
export const Paused = ({ state, pause, onBack, onChange }) => html`
  <section class="card notice paused">
    <h2>You’re on a pause</h2>
    <p>Back on ${longDate(pause.to)}. ${S.wholeDays(state) ? `Your streak of ${S.wholeDays(state)} is safe.` : 'Your plant is safe.'}</p>
    <div class="pair">
      <button type="button" class="btn" onClick=${onBack}>I’m back</button>
      <button type="button" class="btn quiet" onClick=${onChange}>Change</button>
    </div>
  </section>`
