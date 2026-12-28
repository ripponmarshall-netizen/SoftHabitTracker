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
  if (done >= goal) return iso === today ? 'Watered and fed. That’s a full day of growth.' : 'A full day of growth.'
  const more = goal - done
  return done ? `${more} more for a full day of growth.` : `${goal === 1 ? 'One habit makes' : `${goal} habits make`} a full day of growth.`
}

function Week({ state, today, day, onPick }) {
  const monday = S.addDays(day, -((S.parseDay(day).getDay() + 6) % 7))
  const canGoBack = S.addDays(monday, -1) >= state.plan.start
  const next = S.addDays(monday, 7)
  return html`
    <nav class="week" aria-label="Days">
      <button type="button" class="week-move" disabled=${!canGoBack} aria-label="Week before" onClick=${() => onPick(S.addDays(monday, -1))}><${Icon} name="back" size=${18} width=${2} /></button>
      ${Array.from({ length: 7 }, (_, i) => {
        const iso = S.addDays(monday, i)
        const d = S.parseDay(iso)
        const g = S.dayGrowth(state, iso)
        const off = iso > today || iso < state.plan.start
        return html`
          <button type="button" key=${iso} class=${`day${iso === today ? ' today' : ''}${g >= 1 ? ' full' : ''}`} disabled=${off}
            aria-current=${iso === day ? 'date' : undefined} aria-label=${`${longDay(iso)}${off ? '' : `, ${Math.round(g * 100)}% grown`}`} onClick=${() => onPick(iso)}>
            <span>${LETTERS[d.getDay()]}</span>
            <b style=${{ '--p': `${g * 100}%` }}><i>${d.getDate()}</i></b>
          </button>`
      })}
      <button type="button" class="week-move flip" disabled=${next > today} aria-label="Week after" onClick=${() => onPick(next)}><${Icon} name="back" size=${18} width=${2} /></button>
    </nav>`
}

function Row({ habit, done, onToggle, onOpen }) {
  return html`
    <li class=${`habit${done ? ' done' : ''}`} style=${{ '--c': `var(--${habit.colour})` }}>
      <button type="button" class="habit-main" onClick=${onOpen} aria-label=${`Edit ${habit.name}`}>
        <span class="habit-icon"><${Icon} name=${habit.icon} size=${23} /></span>
        <span class="habit-text"><span><em>${habit.name}</em></span>${habit.days.length < 7 && html`<small>${S.daysText(habit.days)}</small>`}</span>
      </button>
      <button type="button" class="tick" role="checkbox" aria-checked=${done} aria-label=${habit.name} onClick=${onToggle}>
        <span>${done && html`<${Icon} name="check" size=${19} width=${2.6} />`}</span>
      </button>
    </li>`
}

export function Today({ state, today, day, pour, onDay, onTick, onAdd, onEdit, onSettings, onPlant }) {
  const habits = S.habitsFor(state, day)
  const done = S.doneOn(state, day)
  const count = habits.filter((h) => done.includes(h.id)).length
  const g = S.growth(state)
  const earned = S.dayGrowth(state, day)
  const isToday = day === today
  return html`
    <main class="page">
      <header class="head">
        <div>
          <p class="hand">${longDay(day)}</p>
          <h1>${isToday ? S.greeting(new Date().getHours()) : dayName(day)}</h1>
        </div>
        <button type="button" class="round" aria-label="Settings" onClick=${onSettings}><${Icon} name="sliders" /></button>
      </header>

      <button type="button" class="hero" onClick=${onPlant} aria-label=${`Your plant: ${STAGES[stageAt(g)][1]}, ${Math.floor(g * 100)}% grown. Open it.`}>
        <span class="hero-text">
          <span class="hand">${STAGES[stageAt(g)][1]}</span>
          <strong>${count} of ${habits.length} done</strong>
          <span class="bar"><i style=${{ width: `${earned * 100}%` }} /></span>
          <small>${dayLine(state, day, today)}</small>
        </span>
        <span class="hero-plant"><${Scene} small g=${g} water=${earned} food=${earned >= 1 ? 1 : 0} bloom=${state.plan.bloom} pour=${pour} label="" /></span>
      </button>

      <${Week} state=${state} today=${today} day=${day} onPick=${onDay} />
      ${!isToday && html`<button type="button" class="link" onClick=${() => onDay(today)}>Back to today</button>`}

      ${S.TIMES.map(([key, name]) => {
        const list = habits.filter((h) => h.when === key)
        return list.length > 0 && html`
          <section class="group" key=${key}>
            <h2>${name}<span class="hand">${list.filter((h) => done.includes(h.id)).length} of ${list.length}</span></h2>
            <ul>${list.map((h) => html`<${Row} key=${h.id} habit=${h} done=${done.includes(h.id)} onToggle=${() => onTick(h, !done.includes(h.id))} onOpen=${() => onEdit(h)} />`)}</ul>
          </section>`
      })}
      ${!habits.length && html`<p class="empty">Nothing on the list for ${isToday ? 'today' : dayName(day)}.</p>`}
      ${isToday && html`<button type="button" class="add" onClick=${onAdd}><${Icon} name="plus" size=${20} width=${2} />Add a habit</button>`}
    </main>`
}
