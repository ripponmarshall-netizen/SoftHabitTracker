import { html } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { STAGES, stageAt } from './plant.js'
import { Icon } from './icons.js'
import { Scene } from './scene.js'

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const longDay = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const dayName = (iso) => S.parseDay(iso).toLocaleDateString('en-GB', { weekday: 'long' })

/** One line on where the day stands, for either page. */
export function dayLine(state, iso, today) {
  const goal = S.goalOn(state, iso)
  const done = S.doneOn(state, iso).length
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
  return html`
    <nav class="week" aria-label="Days">
      ${(back || next <= today) && html`<div class="week-move">
        <button type="button" disabled=${!back} aria-label="Week before" onClick=${() => onPick(S.addDays(monday, -1))}><${Icon} name="back" size=${18} width=${2} /></button>
        <button type="button" class="flip" disabled=${next > today} aria-label="Week after" onClick=${() => onPick(next)}><${Icon} name="back" size=${18} width=${2} /></button>
      </div>`}
      <div class="week-days">
      ${Array.from({ length: 7 }, (_, i) => {
        const iso = S.addDays(monday, i)
        const d = S.parseDay(iso)
        const g = S.dayGrowth(state, iso)
        const off = iso > today || iso < state.plan.start
        return html`
          <button type="button" key=${iso} class=${`day${iso === today ? ' today' : ''}${g >= 1 ? ' full' : ''}`} disabled=${off}
            aria-current=${iso === day ? 'date' : undefined} aria-label=${`${longDay(iso)}${off ? '' : g >= 1 ? ', a full day' : ''}`} onClick=${() => onPick(iso)}>
            <span>${LETTERS[d.getDay()]}</span>
            <svg viewBox="0 0 40 40" aria-hidden="true"><circle class="ring" cx="20" cy="20" r="17.5" /><circle class="ring on" cx="20" cy="20" r="17.5" pathLength="100" stroke-dasharray=${`${g * 100} 100`} opacity=${g ? 1 : 0} /></svg>
            <b>${d.getDate()}</b>
          </button>`
      })}
      </div>
    </nav>`
}

const Row = ({ habit, done, onToggle, onOpen }) => html`
  <li class=${`habit${done ? ' done' : ''}`} style=${{ '--c': `var(--${habit.colour})` }}>
    <button type="button" class="habit-main" onClick=${onOpen} aria-label=${`Edit ${habit.name}`}>
      <span class="habit-icon"><${Icon} name=${habit.icon} size=${22} /></span>
      <span class="habit-text"><span><em>${habit.name}</em></span>${habit.days.length < 7 && html`<small>${S.daysText(habit.days)}</small>`}</span>
    </button>
    <button type="button" class="tick" role="checkbox" aria-checked=${done} aria-label=${habit.name} onClick=${onToggle}>
      <span><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6.5 12.6l3.7 3.7L17.6 8.5" /></svg></span>
    </button>
  </li>`

export function Today({ state, today, day, pour, onDay, onTick, onAdd, onEdit, onSettings, onPlant, onTold, ask, onAccount, onLater }) {
  const habits = S.habitsFor(state, day)
  const done = S.doneOn(state, day)
  const count = habits.filter((h) => done.includes(h.id)).length
  const { g } = S.streak(state)
  const streak = S.wholeDays(state)
  const earned = S.dayGrowth(state, day)
  const goal = S.goalOn(state, day)
  const isToday = day === today
  const miss = S.lostStreak(state) ? S.lastMiss(state) : null
  return html`
    <main class="page">
      <header class="head">
        <div>
          <p class="hand">${longDay(day)}</p>
          <h1>${isToday ? S.greeting(new Date().getHours()) : dayName(day)}</h1>
        </div>
        <button type="button" class="round" aria-label="Settings" onClick=${onSettings}><${Icon} name="sliders" /></button>
      </header>

      ${miss && html`
        <section class="card notice">
          <h2>Your streak started again</h2>
          <p>${dayName(miss)} wasn’t finished, and you’re tracking on hard. The flowers you’ve collected are safe.</p>
          <div class="pair">
            <button type="button" class="btn quiet" onClick=${() => onDay(miss)}>I did finish it</button>
            <button type="button" class="btn quiet" onClick=${onTold}>Start fresh</button>
          </div>
        </section>`}

      ${ask && !miss && html`
        <section class="card notice">
          <h2>${ask === 'again' ? 'Sign in again' : 'Keep your plant safe'}</h2>
          <p>${ask === 'again' ? 'Your sign-in ran out. Everything is still on this phone, but new days aren’t being saved to your account.' : 'It’s only on this phone for now. Save it to an account and a new phone can bring it back.'}</p>
          <div class="pair">
            <button type="button" class="btn" onClick=${onAccount}>${ask === 'again' ? 'Sign in' : 'Save it'}</button>
            ${ask === 'first' && html`<button type="button" class="btn quiet" onClick=${onLater}>Not now</button>`}
          </div>
        </section>`}

      <button type="button" class="hero" onClick=${onPlant} aria-label=${`Your plant: ${streak} day streak, ${STAGES[stageAt(g)][1]}. Open it.`}>
        <span class="hero-text">
          <span class="hero-streak"><strong>${streak}</strong><span>day<br />streak</span></span>
          <span class="drops" aria-hidden="true">${Array.from({ length: goal }, (_, i) => html`<i key=${i} class=${i < done.length ? 'on' : ''} />`)}</span>
          <small>${dayLine(state, day, today)}</small>
        </span>
        <span class="hero-plant"><${Scene} small g=${g} water=${earned} food=${earned >= 1 ? 1 : 0} bud=${S.budNow(state)} flowers=${S.onPlant(state)} pour=${pour} label="" /></span>
      </button>

      <${Week} state=${state} today=${today} day=${day} onPick=${onDay} />
      ${!isToday && html`<button type="button" class="link" onClick=${() => onDay(today)}>Back to today</button>`}

      ${S.TIMES.map(([key, name]) => {
        const list = habits.filter((h) => h.when === key)
        return list.length > 0 && html`
          <section class="group" key=${key}>
            <h2>${name}<span>${list.filter((h) => done.includes(h.id)).length}/${list.length}</span></h2>
            <ul class="card">${list.map((h) => html`<${Row} key=${h.id} habit=${h} done=${done.includes(h.id)} onToggle=${() => onTick(h, !done.includes(h.id))} onOpen=${() => onEdit(h)} />`)}</ul>
          </section>`
      })}
      ${!habits.length && html`<p class="empty">Nothing on the list for ${isToday ? 'today' : dayName(day)}.</p>`}
      ${isToday && html`<button type="button" class="add" onClick=${onAdd}><${Icon} name="plus" size=${20} width=${2} />Add a habit</button>`}
    </main>`
}
