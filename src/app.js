import { html, render, useEffect, useRef, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import { Icon } from './icons.js'
import { AccountForm, AccountRow, Choice } from './account.js'
import { Reveal } from './album.js'
import * as Cloud from './cloud.js'
import { countText, Drink, isWater } from './drink.js'
import { Garden } from './garden.js'
import { Toast, Words } from './motion.js'
import { longDate, PauseForm } from './pause.js'
import { Colours, reduced } from './scene.js'
import { blank, HabitForm, Length, Levels, Setup } from './setup.js'
import { Today } from './today.js'
import { Segmented, Sheet } from './ui.js'
import { Welcome } from './welcome.js'

// ---------------------------------------------------------------- saved on this phone

const KEY = 'softhabits:state'
const THEME = 'softhabits:theme'
const ASKED = 'softhabits:asked'
const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } }
const wipe = (k) => { try { localStorage.removeItem(k) } catch { /* nothing to clear */ } }

/** Everything a state needs when it is opened, or when a new day begins. */
const ready = (state, today) => S.bloom(S.closeDays(state, today), today)

function load() {
  const raw = read(KEY)
  if (!raw) return null
  let state = null
  try { state = S.clean(JSON.parse(raw), S.isoDay()) } catch { /* handled below */ }
  if (!state) { write(`${KEY}:unreadable`, raw); return null } // kept, so it can still be rescued
  return ready(state, S.isoDay())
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
  const now = root.dataset.theme
  const dark = now === 'dark' || (now !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#1f1c19' : '#f7f2e8'))
}

// ---------------------------------------------------------------- sheets

function Backup({ state, onCopied }) {
  const [shown, setShown] = useState(false)
  const box = useRef()
  const text = S.toBackup(state)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      onCopied()
    } catch {
      setShown(true)
      setTimeout(() => box.current?.select(), 0)
    }
  }
  const save = async () => {
    const name = `soft-habits-${S.isoDay()}.json`
    const file = new File([text], name, { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }) } catch { /* they closed it */ }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  // The preview page can't hand over files, so there it is copy only.
  const canSave = !('preview' in document.documentElement.dataset)
  return html`
    <div class="pair">
      <button type="button" class="btn quiet" onClick=${copy}>Copy backup</button>
      ${canSave && html`<button type="button" class="btn quiet" onClick=${save}>Save as a file</button>`}
    </div>
    ${shown && html`<textarea readonly rows="4" ref=${box} aria-label="Your backup">${text}</textarea>`}`
}

function Restore({ replaces, onRestore }) {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const go = (t) => { const s = S.fromBackup(t, S.isoDay()); if (s) onRestore(s); else setWrong(true) }
  const pick = async (e) => { const f = e.currentTarget.files[0]; if (f) go(await f.text()) }
  return html`
    <div class="form">
      ${replaces && html`<p class="lead">This replaces what is on this phone now.</p>`}
      <label class="btn quiet file">Choose a backup file<input type="file" accept="application/json,.json,text/plain" onChange=${pick} /></label>
      <label class="field"><span>Or paste a copied backup</span><textarea rows="4" value=${text} onInput=${(e) => { setText(e.currentTarget.value); setWrong(false) }} /></label>
      ${wrong && html`<p class="wrong" role="alert">That isn’t a Soft Habits backup. Nothing has changed.</p>`}
      <button type="button" class="btn" disabled=${!text.trim()} onClick=${() => go(text)}>Bring it back</button>
    </div>`
}

function Settings({ state, today, theme, onPlan, onPause, onTheme, onRestore, onClear, onCopied, onTour, onAccount, onSignOut }) {
  const [sure, setSure] = useState(false)
  const full = S.growth(state) >= 1
  const pause = S.pauseAhead(state, today)
  return html`
    <div class="form">
      ${!full && html`<div class="field"><span>Length</span><${Length} value=${state.plan.days} min=${Math.min(S.minDays(state), state.plan.days)} onChange=${(days) => onPlan(S.setDays(state, days))} /></div>`}
      <div class="field"><span>Tracking</span><${Levels} value=${state.plan.level} onChange=${(level) => onPlan(S.setLevel(state, level, today))} /></div>
      <div class="field"><span>Pause</span>
        <p class="note">${!pause ? 'Away or unwell? Your streak can wait for you.' : pause.from <= today ? `On now. Back on ${longDate(pause.to)}.` : `From ${longDate(pause.from)}, back on ${longDate(pause.to)}.`}</p>
        <button type="button" class="btn quiet" onClick=${onPause}>${pause ? 'Change your pause' : 'Take a pause'}</button>
      </div>
      <div class="field"><span>Look</span><${Segmented} label="Look" value=${theme} options=${[['auto', 'Phone'], ['light', 'Light'], ['dark', 'Dark']]} onChange=${onTheme} /></div>
      <${AccountRow} onOpen=${onAccount} onSignOut=${onSignOut} />
      <div class="field"><span>Backup copy</span>
        <p class="note">A copy you keep yourself, to bring back here or on another phone.</p>
        <${Backup} state=${state} onCopied=${onCopied} />
        <button type="button" class="btn quiet" onClick=${onRestore}>Bring back a backup</button>
      </div>
      <button type="button" class="btn quiet tour" onClick=${onTour}>See how it works again</button>
      <button type="button" class="link danger" onClick=${() => (sure ? onClear() : setSure(true))}><${Words}>${sure ? 'Tap again. Flowers go too' : 'Clear everything and start over'}<//></button>
    </div>`
}

function NextPlant({ state, onStart }) {
  const [days, setDays] = useState(state.plan.days)
  const [level, setLevel] = useState(state.plan.level)
  return html`
    <div class="form">
      <p class="lead">This one goes on your shelf, under your flowers. Your habits stay the same.</p>
      <div class="field"><span>Length</span><${Length} value=${days} onChange=${setDays} /></div>
      <div class="field"><span>Tracking</span><${Levels} value=${level} onChange=${setLevel} /></div>
      <button type="button" class="btn" onClick=${() => onStart({ days, level })}>Plant a seedling</button>
    </div>`
}

// ---------------------------------------------------------------- the app

/** Moves between pages. The new one slides in from its own side, and where the phone can, the small plant grows into the big one. */
function shift(change, to) {
  if (reduced()) return change()
  const root = document.documentElement
  const go = () => {
    root.dataset.go = to === 'plant' ? 'right' : 'left'
    change()
    clearTimeout(shift.done)
    shift.done = setTimeout(() => { delete root.dataset.go }, 600)
  }
  if (!document.startViewTransition) { root.dataset.plain = ''; return go() }
  document.startViewTransition(() => { go(); return new Promise((done) => { setTimeout(done, 30) }) })
  return undefined
}

function App() {
  const [state, show] = useState(load)
  const live = useRef(state) // always the newest, so saving to the account never works from an old copy
  const setState = (v) => { live.current = typeof v === 'function' ? v(live.current) : v; show(live.current) }
  const cloud = Cloud.useCloud()
  const [today, setToday] = useState(S.isoDay)
  const [day, setDay] = useState(today)
  const [tab, setTab] = useState(() => (location.hash === '#plant' ? 'plant' : 'today'))
  const [sheet, putSheet] = useState(null)
  const opened = useRef(0) // every opening is a new sheet, even of the same kind
  const setSheet = (to) => putSheet(to && { ...to, n: ++opened.current })
  const [toast, setToast] = useState(null)
  const [pour, setPour] = useState(null)
  const [preview, setPreview] = useState(false)
  const [theme, setTheme] = useState(() => read(THEME) || 'auto')
  const [tour, setTour] = useState(() => !state)
  const saves = useRef(true)
  const date = useRef(today)

  useEffect(() => {
    if (!state) return
    const ok = write(KEY, JSON.stringify(state))
    if (!ok && saves.current) setToast({ key: Date.now(), text: 'This phone won’t let the app save. Keep a backup.' })
    saves.current = ok
  }, [state])
  useEffect(() => { Cloud.changed() }, [state])
  useEffect(() => Cloud.connect({
    get: () => live.current,
    // Written at once: what is on the phone and whose account it belongs to must never part.
    put: (fn) => {
      const got = fn(live.current)
      const next = got && got !== live.current ? ready(got, S.isoDay()) : got
      if (next) write(KEY, JSON.stringify(next))
      else wipe(KEY)
      setState(next)
    },
  }), [])
  useEffect(() => { applyTheme(theme) }, [theme])
  // A new day begins, or the other tab changed something, while this one was away.
  useEffect(() => {
    const wake = () => {
      if (document.hidden) return
      const now = S.isoDay()
      if (now === date.current) return
      date.current = now
      setToday(now)
      setDay(now)
      setState((s) => s && ready(s, now))
    }
    const other = (e) => { if (e.key === KEY && e.newValue && e.newValue !== JSON.stringify(live.current)) setState(load()) }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('storage', other)
    const t = setInterval(wake, 60000)
    return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('storage', other); clearInterval(t) }
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), toast.undo ? 5000 : 3500)
    return () => clearTimeout(t)
  }, [toast?.key])

  // Asked once, after the first full day, when there is something worth keeping.
  const [asked, setAsked] = useState(() => Boolean(read(ASKED)))
  const ask = !Cloud.available() || cloud.user || !state ? null : cloud.ended ? 'again' : !asked && S.grownDays(state) >= 1 ? 'first' : null
  const say = (text, undo) => setToast({ key: Date.now() + Math.random(), text, undo })
  const close = () => setSheet(null)
  const go = (to) => shift(() => { setTab(to); setPour(null); setToast(null); setDay(today); window.scrollTo?.(0, 0) }, to)

  /** Adds to a habit's count for the day on show, or takes some off. Always from the newest state, so quick taps all land. */
  const waiting = useRef(null) // the plant's drink, while the water sheet is open
  const log = (habit, more, sheetOpen = false) => {
    const was = live.current
    const count = S.countOn(was, day, habit)
    const next = S.setCount(was, day, habit.id, count + more, today)
    if (next === was) return
    setState(next)
    setToast(null)
    waiting.current = null
    if (more < 0) return
    if (!S.doneOn(next, day).includes(habit.id)) {
      if (!sheetOpen) say(countText(habit, S.countOn(next, day, habit)), () => log(habit, -more))
      return
    }
    const fed = S.dayGrowth(next, day) >= 1 && S.dayGrowth(was, day) < 1
    const water = () => {
      setPour({ key: Date.now(), food: fed })
      if (!fed) return
      const n = S.wholeDays(next)
      say(n ? `A full day. Your streak is ${n}.` : 'A full day')
    }
    if (sheetOpen) waiting.current = water
    else water()
  }
  const tick = (habit) => {
    const count = S.countOn(state, day, habit)
    const done = count >= habit.times
    if (!isWater(habit) || (done && habit.times === 1)) return log(habit, done ? -1 : 1)
    if (!done) log(habit, 1, true)
    return setSheet({ name: 'water', id: habit.id, from: count })
  }
  /** Leaves the water sheet. If it finished the habit, the plant is watered where it can be seen. */
  const leaveWater = (to = null) => {
    setSheet(to)
    const water = waiting.current
    waiting.current = null
    if (!water) return
    window.scrollTo?.({ top: 0, behavior: reduced() ? 'auto' : 'smooth' })
    water()
  }
  const pauseTo = (next, text) => { setState(next); setDay(today); say(text) }
  // New flowers get their own moment, once the plant has had time to open them.
  const fresh = state ? S.onPlant(state).filter((f) => !f.seen) : []
  const [reveal, setReveal] = useState(null)
  useEffect(() => {
    if (!fresh.length || tab !== 'today' || sheet || tour) return undefined
    const t = setTimeout(() => { setToast(null); setReveal(fresh) }, reduced() ? 300 : 2300)
    return () => clearTimeout(t)
  }, [fresh.map((f) => f.id).join(), tab, Boolean(sheet), tour])
  const seenGrowth = (seen) => {
    if (state.seen !== seen) setState((s) => ({ ...s, seen }))
    if (fresh.length) setTimeout(() => setReveal(fresh), 500)
  }
  const restore = (s) => { setState(ready(s, today)); setDay(today); setTab('today'); close(); say('Your backup is back') }

  const sheets = {
    restore: () => html`<${Sheet} key=${sheet.n} title="Bring back a backup" onClose=${close}><${Restore} replaces=${Boolean(state)} onRestore=${restore} /><//>`,
    add: () => html`<${Sheet} key=${sheet.n} title="A new habit" onClose=${close}>${(shut) => html`<${HabitForm} habit=${blank()} action="Add it" onSave=${(h) => { setState(S.addHabit(state, h, today)); shut() }} />`}<//>`,
    edit: () => html`<${Sheet} key=${sheet.n} title="Edit habit" onClose=${close}>${(shut) => html`<${HabitForm} habit=${sheet.habit} action="Save"
      onSave=${(h) => { setState(S.editHabit(state, h.id, h, today)); shut() }}
      onRemove=${() => { const id = sheet.habit.id; setState(S.removeHabit(state, id, today)); shut(); say('Taken off the list', () => setState((s) => S.editHabit(s, id, { to: null }, today))) }} />`}<//>`,
    water: () => {
      const habit = state.habits.find((h) => h.id === sheet.id)
      return habit && html`<${Sheet} key=${sheet.n} kind="water" title=${habit.name} onClose=${() => leaveWater()}>${(shut) => html`<${Drink} habit=${habit} count=${S.countOn(state, day, habit)} from=${sheet.from} today=${day === today}
        onAdd=${(n) => log(habit, n, true)} onEdit=${() => leaveWater({ name: 'edit', habit })} onDone=${shut} />`}<//>`
    },
    pause: () => html`<${Sheet} key=${sheet.n} title=${S.pauseAhead(state, today) ? 'Your pause' : 'Take a pause'} onClose=${close}>${(shut) => html`<${PauseForm} state=${state} today=${today}
      onSave=${(next) => { const p = S.pauseAhead(next, today); shut(); pauseTo(next, p.from <= today ? `Paused. Back on ${longDate(p.to)}.` : `Your pause starts on ${longDate(p.from)}.`) }}
      onEnd=${() => { shut(); pauseTo(S.endPause(state, today), S.pauseOn(state, today) ? 'Welcome back' : 'Your pause is cancelled') }} />`}<//>`,
    settings: () => html`<${Sheet} key=${sheet.n} title="Settings" onClose=${close}><${Settings} state=${state} today=${today} theme=${theme} onPlan=${setState} onPause=${() => setSheet({ name: 'pause' })}
      onTheme=${(t) => { setTheme(t); if (t === 'auto') wipe(THEME); else write(THEME, t) }} onCopied=${() => say('Backup copied')}
      onTour=${() => { close(); setTour(true) }}
      onRestore=${() => setSheet({ name: 'restore' })} onClear=${() => { Cloud.cleared(); wipe(KEY); setState(null); setTab('today'); close() }}
      onAccount=${() => setSheet({ name: 'account' })} onSignOut=${() => { setTab('today'); setTour(true); close() }} /><//>`,
    account: () => html`<${Sheet} key=${sheet.n} title=${cloud.ended ? 'Sign in again' : 'Your account'} onClose=${close}>${(shut) => html`<${AccountForm} hasPlant=${Boolean(state)} onDone=${() => { setTour(false); setTab('today'); shut() }} />`}<//>`,
    next: () => html`<${Sheet} key=${sheet.n} title="Your next plant" onClose=${close}><${NextPlant} state=${state} onStart=${(p) => { setState(S.nextPlant(state, p, today)); close(); go('today') }} /><//>`,
  }

  return html`
    <${Colours} />
    ${tour && html`<${Welcome} today=${today} again=${Boolean(state)} onDone=${() => setTour(false)} />`}
    ${!state
      ? !tour && html`<${Setup} onRestore=${() => setSheet({ name: 'restore' })} onAccount=${Cloud.available() && !cloud.user && (() => setSheet({ name: 'account' }))} onDone=${(p) => { setState(S.start(p, today)); go('plant') }} />`
      : tab === 'today'
        ? html`<${Today} state=${state} today=${today} day=${day} pour=${pour} hold=${sheet?.name === 'water'} onDay=${(d) => { setDay(d < state.plan.start ? state.plan.start : d > today ? today : d); setPour(null) }} onTick=${tick}
            onAdd=${() => setSheet({ name: 'add' })} onEdit=${(habit) => setSheet(isWater(habit) ? { name: 'water', id: habit.id, from: S.countOn(state, day, habit) } : { name: 'edit', habit })} onPause=${() => setSheet({ name: 'pause' })} onBack=${() => pauseTo(S.endPause(state, today), 'Welcome back')} onSettings=${() => setSheet({ name: 'settings' })} onPlant=${() => go('plant')} onTold=${() => setState(S.tellMiss(state))}
            ask=${ask} onAccount=${() => setSheet({ name: 'account' })} onLater=${() => { write(ASKED, '1'); setAsked(true) }} />`
        : html`<${Garden} key=${state.plan.start + state.shelf.length} state=${state} today=${today} onSeen=${seenGrowth} onNext=${() => setSheet({ name: 'next' })} onPreview=${setPreview} />`}
    ${state && !(preview && tab === 'plant') && html`
      <nav class="tabs" aria-label="Pages" data-at=${tab}>
        <button type="button" aria-current=${tab === 'today' ? 'page' : undefined} onClick=${() => go('today')}><${Icon} name="list" />Today</button>
        <button type="button" aria-current=${tab === 'plant' ? 'page' : undefined} onClick=${() => go('plant')}><${Icon} name="sprout" />Plant</button>
      </nav>`}
    <${Toast} toast=${toast} onUndo=${() => { toast.undo(); setToast(null) }} />
    ${sheet && (state || ['restore', 'account'].includes(sheet.name)) && sheets[sheet.name]()}
    ${cloud.status.name === 'choose' && cloud.theirs && state && html`<${Choice} mine=${state} theirs=${cloud.theirs.state} onPick=${(which) => { setTour(false); setTab('today'); Cloud.choose(which) }} />`}
    ${reveal && state && html`<${Reveal} flowers=${reveal} total=${S.collected(state).size} onDone=${() => { setReveal(null); setState((s) => S.seeFlowers(s)) }} />`}`
}

// iPhone Safari only shows pressed states once something listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true })

// Lets the app open with no signal. See sw.js.
if (Cloud.available() && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})

render(html`<${App} />`, document.getElementById('app'))
