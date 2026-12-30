import { html, useRef } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { countText, isWater } from './drink.js'
import { STAGES, stageAt } from './plant.js'
import { Icon } from './icons.js'
import { Fold, Num, Rows, useSide, Words } from './motion.js'
import { Paused } from './pause.js'
import { Scene } from './scene.js'

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const longDay = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const dayName = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'long' })

/** One line on where the day stands, for either page. */
export function dayLine(state, iso, today) {
  const goal = S.goalOn(state, iso)
  const done = S.doneOn(state, iso).length
  if (S.pauseOn(state, iso)) return iso === today ? 'On a pause. The streak waits for you.' : 'A paused day.'
  if (!goal) return 'Nothing on the list, so the plant is resting.'
  if (done >= goal) return iso === today ? 'Watered and fed. Today is a full day.' : 'This was a full day.'
  const more = goal - done
  if (iso < today) return `${more} short of a full day.`
  return done ? `${more} more for a full day` : `${goal} ${goal === 1 ? 'habit makes' : 'habits make'} a full day`
}

function Week({ state, today, day, onPick }) {
  const monday = S.addDays(day, -((S.parseDay(day).getDay() + 6) % 7))
  const next = S.addDays(monday, 7)
  const back = S.addDays(monday, -1) >= state.plan.start
  const side = useSide(monday)
  return html`
    <nav class="week" aria-label="Days">
      ${(back || next <= today) && html`<div class="week-move">
        <button type="button" disabled=${!back} aria-label="Week before" onClick=${() => onPick(S.addDays(monday, -1))}><${Icon} name="back" size=${18} width=${2} /></button>
        <button type="button" class="flip" disabled=${next > today} aria-label="Week after" onClick=${() => onPick(next)}><${Icon} name="back" size=${18} width=${2} /></button>
      </div>`}
      <div class="week-days" key=${monday} data-from=${side}>
      ${Array.from({ length: 7 }, (_, i) => {
        const iso = S.addDays(monday, i)
        const d = S.parseDay(iso)
        const g = S.dayGrowth(state, iso)
        const off = iso > today || iso < state.plan.start
        const rest = S.pauseOn(state, iso)
        return html`
          <button type="button" key=${iso} class=${`day${iso === today ? ' today' : ''}${g >= 1 ? ' full' : ''}${rest ? ' rest' : ''}`} disabled=${off}
            aria-current=${iso === day ? 'date' : undefined} aria-label=${`${longDay(iso)}${rest ? ', paused' : off ? '' : g >= 1 ? ', a full day' : ''}`} onClick=${() => onPick(iso)}>
            <span>${LETTERS[d.getDay()]}</span>
            <svg viewBox="0 0 40 40" aria-hidden="true"><circle class="ring" cx="20" cy="20" r="17.5" /><circle class="ring on" cx="20" cy="20" r="17.5" pathLength="100" stroke-dasharray=${`${g * 100} 100`} opacity=${g ? 1 : 0} /></svg>
            <b>${d.getDate()}</b>
          </button>`
      })}
      </div>
    </nav>`
}

/** The tick in a circle. It draws itself when its circle is turned on. */
export const Mark = () => html`<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6.5 12.6l3.7 3.7L17.6 8.5" /></svg>`

const Row = ({ habit, count, onTick, onOpen }) => {
  const done = count >= habit.times
  const many = habit.times > 1
  const days = habit.days.length < 7 && S.daysText(habit.days)
  // Only a tick made here and now gets its little show, not every one each time the page opens.
  const last = useRef(count)
  const hit = useRef(false)
  if (last.current !== count) { hit.current = done; last.current = count }
  return html`
  <div class=${`habit${done ? ' done' : ''}${done && hit.current ? ' hit' : ''}${many ? ' many' : ''}`} style=${{ '--c': `var(--${habit.colour})`, '--part': count / habit.times }}>
    <button type="button" class="habit-main" onClick=${onOpen} aria-label=${isWater(habit) ? `Open ${habit.name}` : `Edit ${habit.name}`}>
      <span class="habit-icon"><${Icon} name=${habit.icon} size=${22} /></span>
      <span class="habit-text"><span><em>${habit.name}</em></span>${(many || days) && html`<small>${many && html`<${Num} small value=${count} />${countText(habit, count).slice(String(count).length)}`}${many && days ? ' · ' : ''}${days}</small>`}</span>
    </button>
    <button type="button" class="tick" role=${many ? undefined : 'checkbox'} aria-checked=${many ? undefined : done} aria-label=${many ? `${habit.name}: ${countText(habit, count)}. ${done ? 'Change it' : 'Add one'}` : habit.name} onClick=${onTick}>
      <span>
        ${many && html`<svg class="part" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.75" /><circle class="on" cx="16" cy="16" r="14.75" pathLength="100" stroke-dasharray=${`${(100 * count) / habit.times} 100`} opacity=${count ? 1 : 0} /></svg>`}
        ${many && html`<i class="plus"><${Icon} name="plus" size=${18} width=${2.2} /></i>`}
        <${Mark} />
      </span>
    </button>
  </div>`
}

export function Today({ state, today, day, pour, hold = false, onDay, onTick, onAdd, onEdit, onPause, onBack, onSettings, onPlant, onTold, ask, onAccount, onLater }) {
  const habits = S.habitsFor(state, day)
  const done = S.doneOn(state, day)
  const { g } = S.streak(state)
  const streak = S.wholeDays(state)
  const earned = S.dayGrowth(state, day)
  const pause = S.pauseOn(state, day)
  const goal = pause ? 0 : S.goalOn(state, day)
  const isToday = day === today
  const miss = S.lostStreak(state) ? S.lastMiss(state) : null
  const side = useSide(day)
  const asks = Boolean(ask && !miss)
  return html`
    <main class="page">
      <header class="head">
        <div>
          <p class="hand">${longDay(day)}</p>
          <h1>${isToday ? S.greeting(new Date().getHours()) : dayName(day)}</h1>
        </div>
        <button type="button" class="round" aria-label="Settings" onClick=${onSettings}><${Icon} name="sliders" /></button>
      </header>

      <${Fold} show=${Boolean(miss)}>
        ${miss && html`<section class="card notice">
          <h2>Your streak started again</h2>
          <p>${dayName(miss)} wasn’t finished, and you’re tracking on hard. The flowers you’ve collected are safe.</p>
          <div class="pair">
            <button type="button" class="btn quiet" onClick=${() => onDay(miss)}>I did finish it</button>
            <button type="button" class="btn quiet" onClick=${onTold}>Start fresh</button>
          </div>
        </section>`}
      <//>
      <${Fold} show=${asks}>
        ${asks && html`<section class="card notice">
          <h2>${ask === 'again' ? 'Sign in again' : 'Keep your plant safe'}</h2>
          <p>${ask === 'again' ? 'Your sign-in ran out. Everything is still on this phone, but new days aren’t being saved to your account.' : 'It’s only on this phone for now. Save it to an account and a new phone can bring it back.'}</p>
          <div class="pair">
            <button type="button" class="btn" onClick=${onAccount}>${ask === 'again' ? 'Sign in' : 'Save it'}</button>
            ${ask === 'first' && html`<button type="button" class="btn quiet" onClick=${onLater}>Not now</button>`}
          </div>
        </section>`}
      <//>
      <${Fold} show=${Boolean(pause && isToday)}>${pause && isToday && html`<${Paused} state=${state} pause=${pause} onBack=${onBack} onChange=${onPause} />`}<//>

      <button type="button" class="hero" onClick=${onPlant} aria-label=${`Your plant: ${streak} day streak, ${STAGES[stageAt(g)][1]}. Open it.`}>
        <span class="hero-text">
          <span class="hero-streak"><strong><${Num} value=${streak} /></strong><span>day<br />streak</span></span>
          <span class="drops" aria-hidden="true">${Array.from({ length: goal }, (_, i) => html`<i key=${i} class=${i < done.length ? 'on' : ''} />`)}</span>
          <small><${Words}>${dayLine(state, day, today)}<//></small>
        </span>
        <span class="hero-plant"><${Scene} small hold=${hold} g=${g} water=${earned} food=${earned >= 1 ? 1 : 0} bud=${S.budNow(state)} flowers=${S.onPlant(state)} pour=${pour} label="" /></span>
      </button>

      <${Week} state=${state} today=${today} day=${day} onPick=${onDay} />
      ${!isToday && html`<button type="button" class="link" onClick=${() => onDay(today)}>Back to today</button>`}

      <div key=${day} data-from=${side}>
      ${S.TIMES.map(([key, name]) => {
        const list = habits.filter((h) => h.when === key)
        return html`
          <${Fold} key=${key} show=${list.length > 0}><section class="group">
            <h2>${name}<span><${Num} small value=${list.filter((h) => done.includes(h.id)).length} />/<${Num} small value=${list.length} /></span></h2>
            <ul class="card"><${Rows} items=${list} row=${(h) => html`<${Row} habit=${h} count=${S.countOn(state, day, h)} onTick=${() => onTick(h)} onOpen=${() => onEdit(h)} />`} /></ul>
          </section><//>`
      })}
      <${Fold} show=${!habits.length && !(pause && isToday)}><p class="empty">${pause ? 'A paused day. Nothing was asked of you.' : `Nothing on the list for ${isToday ? 'today' : dayName(day)}.`}</p><//>
      <${Fold} show=${isToday && !pause}><button type="button" class="add" onClick=${onAdd}><${Icon} name="plus" size=${20} width=${2} />Add a habit</button><//>
      </div>
    </main>`
}
