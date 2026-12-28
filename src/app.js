import { html, render, useEffect, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { READY_NOTES, REPLY, SCENES, scene } from './demo.js'
import { Face, Flower, HABIT_ICONS, Icon } from './icons.js'
import { Petals, Segmented, Sheet } from './ui.js'

// ---------------------------------------------------------------- saved on this phone

const KEY = 'softhabits:demo'
const THEME = 'softhabits:theme'
const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode: it just won't be kept */ } }

function load() {
  const wanted = new URLSearchParams(location.search).get('scene')
  if (wanted) return scene(wanted)
  try {
    const saved = JSON.parse(read(KEY))
    // The made-up day is only good for the day it was made.
    if (saved?.v === 1 && saved.day === S.isoDay()) return saved.state
  } catch { /* start fresh */ }
  return scene()
}

function applyTheme(theme) {
  const root = document.documentElement
  if (theme === 'light' || theme === 'dark') {
    root.dataset.theme = theme
    root.dataset.picked = ''
  } else if ('picked' in root.dataset) {
    delete root.dataset.theme
    delete root.dataset.picked
  }
  // The phone's own bars match the page.
  const now = root.dataset.theme
  const dark = now === 'dark' || (now !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#1c1420' : '#fdf4ec'))
}

const TONES = ['butter', 'peri', 'sage', 'lav', 'peach']

// ---------------------------------------------------------------- Today

function PairHero({ state, day, onMine, onTheirs }) {
  const mine = S.checkinOf(state, day, 'me')
  const theirs = S.checkinOf(state, day, 'friend')
  const { me, friend, onBreak } = state
  const myWord = onBreak ? 'Taking a break' : mine ? S.moodLabel(mine.mood) : 'How’s today?'
  const theirWord = theirs ? S.moodLabel(theirs.mood) : 'Not in yet'
  const line = onBreak
    ? `${friend.name} knows you’re resting, and nothing is lost.`
    : mine && theirs ? 'You’re both here today.'
      : theirs ? `${friend.name}’s here. Tap your flower to join in.`
        : mine ? `You’re here. ${friend.name} will see it next time they look.`
          : 'Tap your flower to say how today is.'
  return html`
    <section class="pair" aria-label="You two today">
      <div class="pair-row">
        <button type="button" class="person" onClick=${onMine} aria-label=${`${me.name}: ${myWord}`}>
          <${Flower} who="me" mood=${onBreak ? 'resting' : mine?.mood} waiting />
          <b>${me.name}</b><small>${myWord}</small>
        </button>
        <button type="button" class="person" onClick=${onTheirs} aria-label=${`${friend.name}: ${theirWord}`}>
          <${Flower} who="friend" mood=${theirs?.mood} />
          <b>${friend.name}</b><small>${theirWord}</small>
        </button>
      </div>
      <p class="pair-line" role="status">${line}</p>
    </section>`
}

function HabitRow({ habit, tone, tick, friend, onToggle, onOpen }) {
  const done = S.isDone(tick)
  const sub = tick === 'rest' ? 'Not today, and that’s fine' : tick === 'small' ? 'Smaller, and it counts' : habit.shared ? null : 'Just for you'
  return html`
    <li class=${`habit${done ? ' done' : ''}${tick === 'rest' ? ' rest' : ''}`} style=${{ '--tone': `var(--soft-${tone})` }}>
      <button type="button" class="habit-main" onClick=${onOpen} aria-label=${`${habit.name}, options`}>
        <span class="habit-icon"><${Icon} name=${habit.icon} /></span>
        <span class="habit-text"><span>${habit.name}</span>${sub && html`<small>${sub}</small>`}</span>
      </button>
      <button type="button" class="tick" aria-pressed=${done} aria-label=${`${habit.name}${done ? ', done' : ''}`} onClick=${onToggle}>
        <span class="tick-shape" />
        ${done && html`<${Icon} name="check" size=${20} width=${2.6} />`}
        ${tick === 'rest' && html`<${Icon} name="moon" size=${18} width=${1.8} />`}
      </button>
    </li>`
}

function MyDay({ state, day, burst, onToggle, onOpen, onAdd, onBack }) {
  const list = S.habitsFor(state, day)
  if (state.onBreak) {
    return html`
      <section class="card soft-lav">
        <h2>You’re taking a break</h2>
        <p>Your habits and your days together will be here when you’re ready.</p>
        <button type="button" class="btn" onClick=${onBack}>I’m back</button>
      </section>`
  }
  if (!state.habits.length) {
    return html`
      <section class="card">
        <h2>My day</h2>
        <p>What’s one small thing you’d like to do for yourself?</p>
        <button type="button" class="btn" onClick=${onAdd}>Add it</button>
      </section>`
  }
  return html`
    <section class="card" aria-labelledby="my-day">
      <div class="card-head">
        <h2 id="my-day">My day</h2>
        ${state.habits.length < S.MAX_HABITS && html`<button type="button" class="icon-btn" aria-label="Add a habit" onClick=${onAdd}><${Icon} name="plus" size=${20} width=${2} /></button>`}
      </div>
      ${list.length ? html`
        <ul class="habits">
          ${list.map((h) => html`<${HabitRow} key=${h.id} habit=${h} tone=${TONES[state.habits.indexOf(h) % TONES.length]} tick=${S.tickOf(state, day, h.id)}
            onToggle=${() => onToggle(h)} onOpen=${() => onOpen(h)} />`)}
        </ul>` : html`<p>Nothing planned today. Enjoy it.</p>`}
      ${S.dayComplete(state, day) && html`<p class="all-done"><${Icon} name="heart" size=${17} solid />That’s everything you wanted today.${burst > 0 && html`<${Petals} key=${burst} />`}</p>`}
    </section>`
}

function FriendDay({ state, day, onHello, onInvite }) {
  const { friend } = state
  const theirs = S.checkinOf(state, day, 'friend')
  if (state.scene === 'new') {
    return html`
      <section class="card" aria-label=${`${friend.name}’s day`}>
        <h2>${friend.name}’s day</h2>
        <p>When ${friend.name} adds something, you’ll see it here.</p>
      </section>`
  }
  if (friend.away >= 3) {
    return html`
      <section class="card soft-peri">
        <h2>${friend.name}’s been quiet</h2>
        <p>It might be a good day to say hello.</p>
        <button type="button" class="btn" onClick=${onHello}>Say hello</button>
      </section>`
  }
  return html`
    <section class="card" aria-labelledby="their-day">
      <div class="card-head"><h2 id="their-day">${friend.name}’s day</h2></div>
      ${theirs?.line && html`<p class="said">${theirs.line}</p>`}
      <ul class="habits theirs">
        ${state.friendHabits.map((h) => html`
          <li key=${h.id} class=${`habit${h.done ? ' done' : ''}`}>
            <span class="habit-main"><span class="habit-icon"><${Icon} name=${h.icon} /></span><span class="habit-text"><span>${h.name}</span></span></span>
            <span class="tick" role="img" aria-label=${h.done ? 'Done' : 'Later'}>${h.done && html`<span class="tick-shape" /><${Icon} name="check" size=${20} width=${2.6} />`}</span>
          </li>`)}
      </ul>
    </section>`
}

// ---------------------------------------------------------------- Together

const WHEN = new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
const FULL = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

function Together({ state, day, onNote }) {
  const n = S.daysTogether(state)
  const { friend } = state
  return html`
    <section class="count" aria-label=${`${n} days together`}>
      <span class="count-num">${n}</span>
      <p><b>${n === 1 ? 'day together' : 'days together'}</b><br />${n ? 'Days you both checked in. It only ever goes up.' : `It starts the first day you and ${friend.name} both check in.`}</p>
    </section>
    <section class="card" aria-label="The last four weeks">
      <div class="weeks" role="list">
        ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => html`<span key=${`h${i}`} class="wd" aria-hidden="true">${d}</span>`)}
        ${S.fourWeeks(day).map((d, i) => {
          const both = S.wasTogether(state, d)
          return html`<span key=${d} role="listitem" aria-label=${`${FULL.format(S.parseDay(d))}${both ? ', together' : ''}`} style=${{ '--i': i }}
            class=${`wk${both ? ' both' : ''}${d === day ? ' today' : ''}${d > day ? ' ahead' : ''}`}><span>${S.parseDay(d).getDate()}</span></span>`
        })}
      </div>
    </section>
    <section class="notes" aria-labelledby="notes">
      <h2 id="notes">Little notes</h2>
      ${state.notes.length ? state.notes.slice(-5).map((m) => html`
        <p key=${m.id} class=${`bubble ${m.from}`}>${m.text}<small>${WHEN.format(m.at)}</small></p>`)
        : html`<p class="quiet">Nothing yet. A few kind words is plenty.</p>`}
      <button type="button" class="btn secondary" onClick=${onNote}>Write to ${friend.name}</button>
    </section>`
}

// ---------------------------------------------------------------- sheets

function CheckinSheet({ state, day, onSave, onClose }) {
  const was = S.checkinOf(state, day, 'me')
  const [mood, setMood] = useState(was?.mood ?? null)
  const [line, setLine] = useState(was?.line ?? '')
  return html`
    <${Sheet} title="How’s today?" onClose=${onClose}>${(close) => html`
      <div class="moods" role="radiogroup" aria-label="How’s today?">
        ${S.MOODS.map((m) => html`
          <button type="button" role="radio" key=${m.id} aria-checked=${mood === m.id} class=${`mood ${m.id}${mood === m.id ? ' on' : ''}`} onClick=${() => setMood(m.id)}>
            <span class="mood-flower"><span class="flower-petals" /><${Face} mood=${m.id} size=${36} /></span>${m.label}
          </button>`)}
      </div>
      <label class="field"><span>A line for ${state.friend.name}, if you like</span>
        <input class="input" id="checkin-line" type="text" maxlength="140" autocomplete="off" value=${line} onInput=${(e) => setLine(e.target.value)} />
      </label>
      <button type="button" class="btn wide" disabled=${!mood} onClick=${() => { onSave(mood, line); close() }}>Check in</button>
      <p class="fine">${state.friend.name} sees this and the habits you share. Nothing else.</p>`}
    </${Sheet}>`
}

function NoteSheet({ state, start = '', onSend, onClose }) {
  const { friend } = state
  const [text, setText] = useState(start)
  const send = (words, close) => { onSend(words); close() }
  return html`
    <${Sheet} title=${`Cheer ${friend.name} on`} onClose=${onClose}>${(close) => html`
      <p class="likes">${friend.name} likes it <b>${friend.style}</b>.</p>
      <div class="ready">
        ${READY_NOTES[friend.style].map((t) => html`<button type="button" key=${t} class="chip" onClick=${() => send(t, close)}>${t}</button>`)}
      </div>
      <form class="write" onSubmit=${(e) => { e.preventDefault(); if (text.trim()) send(text, close) }}>
        <input class="input" id="note-text" type="text" maxlength="140" autocomplete="off" enterkeyhint="send" aria-label="Your own words" placeholder="Or your own words" value=${text} onInput=${(e) => setText(e.target.value)} />
        <button type="submit" class="send" aria-label="Send" disabled=${!text.trim()}><${Icon} name="up" size=${22} width=${2.2} /></button>
      </form>`}
    </${Sheet}>`
}

function HabitSheet({ state, day, habit, onTick, onEdit, onRemove, onClose }) {
  const h = state.habits.find((x) => x.id === habit.id) ?? habit
  const tick = S.tickOf(state, day, h.id)
  return html`
    <${Sheet} title=${h.name} onClose=${onClose}>${(close) => html`
      <div class="options">
        <button type="button" class=${`option butter${tick === 'small' ? ' on' : ''}`} onClick=${() => { onTick(h, tick === 'small' ? null : 'small'); close() }}>
          <${Icon} name="leaf" /><span><b>I did a smaller version</b><small>It counts just the same</small></span></button>
        <button type="button" class=${`option lav${tick === 'rest' ? ' on' : ''}`} onClick=${() => { onTick(h, tick === 'rest' ? null : 'rest'); close() }}>
          <${Icon} name="moon" /><span><b>Not today</b><small>Nothing is lost</small></span></button>
      </div>
      <div class="field"><span>Who sees it</span>
        <${Segmented} label="Who sees it" value=${h.shared} options=${[[true, `${state.friend.name} and me`], [false, 'Just me']]} onChange=${(shared) => onEdit(h.id, { shared })} />
      </div>
      <p class="fine">${S.daysText(h.days)}</p>
      <button type="button" class="btn plain" onClick=${() => { onRemove(h.id); close() }}>Remove this habit</button>`}
    </${Sheet}>`
}

const WEEK = [[1, 'M', 'Monday'], [2, 'T', 'Tuesday'], [3, 'W', 'Wednesday'], [4, 'T', 'Thursday'], [5, 'F', 'Friday'], [6, 'S', 'Saturday'], [0, 'S', 'Sunday']]

function AddSheet({ state, onAdd, onClose }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('heart')
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6])
  const [shared, setShared] = useState(null)
  const flip = (d) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])
  return html`
    <${Sheet} title="Something for you" onClose=${onClose}>${(close) => html`
      <label class="field"><span>What would you like to do?</span>
        <input class="input" id="habit-name" type="text" maxlength="40" autocomplete="off" placeholder="Read a few pages" value=${name} onInput=${(e) => setName(e.target.value)} />
      </label>
      <div class="icons" role="radiogroup" aria-label="Picture">
        ${HABIT_ICONS.map(([id, label]) => html`<button type="button" role="radio" key=${id} aria-label=${label} aria-checked=${icon === id} class=${icon === id ? 'on' : ''} onClick=${() => setIcon(id)}><${Icon} name=${id} /></button>`)}
      </div>
      <div class="field"><span>On these days</span>
        <div class="days">${WEEK.map(([d, letter, full]) => html`<button type="button" key=${d} aria-label=${full} aria-pressed=${days.includes(d)} class=${days.includes(d) ? 'on' : ''} onClick=${() => flip(d)}>${letter}</button>`)}</div>
      </div>
      <div class="field"><span>Who sees it</span>
        <${Segmented} label="Who sees it" value=${shared} options=${[[true, `${state.friend.name} and me`], [false, 'Just me']]} onChange=${setShared} />
      </div>
      <button type="button" class="btn wide" disabled=${!name.trim() || shared === null || !days.length} onClick=${() => { onAdd({ name, icon, days, shared }); close() }}>Add</button>`}
    </${Sheet}>`
}

function MeSheet({ state, theme, onTheme, onStyle, onBreak, onClose }) {
  const { me, friend } = state
  return html`
    <${Sheet} title=${me.name} onClose=${onClose}>
      <div class="field"><span>I like to be cheered on</span>
        <${Segmented} label="I like to be cheered on" value=${me.style} options=${[['gentle', 'Gently'], ['direct', 'Directly'], ['funny', 'With jokes']]} onChange=${onStyle} />
      </div>
      <button type="button" class="switch-row" role="switch" aria-checked=${state.onBreak} onClick=${() => onBreak(!state.onBreak)}>
        <span><b>Take a break</b><small>${friend.name} sees only that you’re resting</small></span><i class="switch" />
      </button>
      <div class="field"><span>Look</span>
        <${Segmented} label="Look" value=${theme} options=${[['system', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']]} onChange=${onTheme} />
      </div>
    </${Sheet}>`
}

const SceneSheet = ({ state, onPick, onClose }) => html`
  <${Sheet} title="Try another day" onClose=${onClose}>${(close) => html`
    <p class="likes">Simone and Kerry are made up. Nothing here is sent or saved online.</p>
    <div class="ready">${SCENES.map(([id, label]) => html`<button type="button" key=${id} class=${`chip${state.scene === id ? ' on' : ''}`} onClick=${() => { onPick(id); close() }}>${label}</button>`)}</div>`}
  </${Sheet}>`

// ---------------------------------------------------------------- the app

function App() {
  const q = useRef(new URLSearchParams(location.search)).current
  const [state, setState] = useState(load)
  const [tab, setTab] = useState(q.get('tab') || 'today')
  const [sheet, setSheet] = useState(() => (q.get('sheet') ? { name: q.get('sheet'), habit: state.habits[1] } : null))
  const [toast, setToast] = useState(null)
  const [burst, setBurst] = useState(0)
  const [theme, setTheme] = useState(q.get('theme') || read(THEME) || 'system')
  const [day, setDay] = useState(() => S.isoDay())
  const timers = useRef([])

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  const say = (text) => setToast({ text, key: Date.now() })

  useEffect(() => { write(KEY, JSON.stringify({ v: 1, day, state })) }, [state, day])
  useEffect(() => { applyTheme(theme); write(THEME, theme) }, [theme])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    // Opened again tomorrow: a new day, with nothing carried over against anyone.
    const wake = () => { if (document.visibilityState === 'visible') setDay(S.isoDay()) }
    document.addEventListener('visibilitychange', wake)
    return () => { document.removeEventListener('visibilitychange', wake); timers.current.forEach(clearTimeout) }
  }, [])

  const open = (name, extra) => setSheet({ name, ...extra })
  const shut = () => setSheet(null)
  const go = (to) => { setTab(to); window.scrollTo(0, 0) }

  const tick = (h, value) => {
    const next = S.setTick(state, day, h.id, value)
    if (!S.dayComplete(state, day) && S.dayComplete(next, day)) setBurst(Date.now())
    setState(next)
  }
  const send = (text) => {
    setState((s) => ({ ...S.sendNote(s, 'me', text), friend: { ...s.friend } }))
    say(`Sent to ${state.friend.name}`)
    later(() => { setState((s) => S.sendNote(s, 'friend', REPLY)); say(`${state.friend.name}: ${REPLY}`) }, 4200)
  }
  const checkIn = (mood, line) => {
    const was = S.wasTogether(state, day)
    const next = S.checkIn(state, day, 'me', mood, line)
    setState({ ...next, onBreak: false })
    if (!was && S.wasTogether(next, day)) say(`That’s ${S.daysTogether(next)} ${S.daysTogether(next) === 1 ? 'day' : 'days'} together`)
  }

  const { me, friend } = state
  const first = me.name.slice(0, 1)
  return html`
    <div class="decor" data-tab=${tab} aria-hidden="true" />
    <main key=${tab} class="page" data-tab=${tab}>
      <header class="page-head">
        <div><p class="eyebrow">${tab === 'today' ? S.greeting(me.name) : `You and ${friend.name}`}</p><h1>${tab === 'today' ? 'Today' : 'Together'}</h1></div>
        <button type="button" class="avatar" aria-label="Your settings" onClick=${() => open('me')}>${first}</button>
      </header>
      ${tab === 'today' ? html`
        <${PairHero} state=${state} day=${day} onMine=${() => open('checkin')} onTheirs=${() => open('note')} />
        <${MyDay} state=${state} day=${day} burst=${burst} onToggle=${(h) => tick(h, S.isDone(S.tickOf(state, day, h.id)) ? null : 'done')}
          onOpen=${(h) => open('habit', { habit: h })} onAdd=${() => open('add')} onBack=${() => setState(S.setBreak(state, false))} />
        <${FriendDay} state=${state} day=${day} onHello=${() => open('note')} />`
        : html`<${Together} state=${state} day=${day} onNote=${() => open('note')} />`}
      <button type="button" class="preview" onClick=${() => open('scenes')}>Preview with made-up people. <u>Try another day</u></button>
    </main>

    <nav class="tab-bar" aria-label="Main">
      <svg class="tab-bump" viewBox="0 0 124 32" aria-hidden="true"><path d="M0 24C24 24 26 0 62 0s38 24 62 24v8H0z" /></svg>
      <button type="button" class=${`tab${tab === 'today' ? ' on' : ''}`} aria-current=${tab === 'today' ? 'page' : undefined} onClick=${() => go('today')}><span><${Icon} name="sun" /></span>Today</button>
      <button type="button" class="tab cheer" onClick=${() => open('note')} aria-label=${`Cheer ${friend.name} on`}><span><${Icon} name="heart" size=${27} width=${1.9} /></span>Cheer</button>
      <button type="button" class=${`tab${tab === 'together' ? ' on' : ''}`} aria-current=${tab === 'together' ? 'page' : undefined} onClick=${() => go('together')}><span><${Icon} name="pair" /></span>Together</button>
    </nav>

    ${sheet?.name === 'checkin' && html`<${CheckinSheet} state=${state} day=${day} onSave=${checkIn} onClose=${shut} />`}
    ${sheet?.name === 'note' && html`<${NoteSheet} state=${state} onSend=${send} onClose=${shut} />`}
    ${sheet?.name === 'habit' && html`<${HabitSheet} state=${state} day=${day} habit=${sheet.habit} onTick=${tick}
      onEdit=${(id, patch) => setState(S.editHabit(state, id, patch))} onRemove=${(id) => { setState(S.removeHabit(state, id)); say('Removed') }} onClose=${shut} />`}
    ${sheet?.name === 'add' && html`<${AddSheet} state=${state} onAdd=${(h) => setState(S.addHabit(state, h))} onClose=${shut} />`}
    ${sheet?.name === 'me' && html`<${MeSheet} state=${state} theme=${theme} onTheme=${setTheme} onStyle=${(v) => setState(S.setStyle(state, v))} onBreak=${(on) => setState(S.setBreak(state, on))} onClose=${shut} />`}
    ${sheet?.name === 'scenes' && html`<${SceneSheet} state=${state} onPick=${(id) => { setState(scene(id)); go('today') }} onClose=${shut} />`}
    <div class="toast-box" role="status">${toast && html`<div class="toast" key=${toast.key}>${toast.text}</div>`}</div>`
}

render(html`<${App} />`, document.getElementById('app'))
