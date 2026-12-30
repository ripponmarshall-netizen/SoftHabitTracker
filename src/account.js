import { html, useState } from '../vendor/htm-preact.js'
import * as S from './store.js'
import * as Cloud from './cloud.js'
import { Icon } from './icons.js'
import { Words } from './motion.js'
import { Scene } from './scene.js'
import { Sheet } from './ui.js'

const ago = (at) => {
  const min = Math.floor((Date.now() - at) / 60000)
  return min < 1 ? 'Saved just now' : min < 60 ? `Saved ${min} min ago` : `Saved at ${new Date(at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' })}`
}

/** The account in Settings: how to save the plant, or whose account it is saved to. */
export function AccountRow({ onOpen, onSignOut }) {
  const { user, ended, status } = Cloud.useCloud()
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState('')
  const out = async () => {
    if (!sure) return setSure(true)
    setBusy(true)
    setWrong('')
    try { await Cloud.signOut(); onSignOut() } catch (e) { setWrong(e.message); setBusy(false); setSure(false) }
    return undefined
  }
  if (!user) {
    return html`
      <div class="field"><span>Account</span>
        <p class="note">${!Cloud.available() ? 'Signing in only works on the live version of the app, not in this preview.' : ended ? 'Your sign-in ran out. Everything is still on this phone.' : 'Your plant is only on this phone. Save it to an account and a new phone can bring it back.'}</p>
        ${Cloud.available() && html`<button type="button" class="btn" onClick=${onOpen}>${ended ? 'Sign in again' : 'Save it to an account'}</button>`}
      </div>`
  }
  const fine = !['offline', 'problem'].includes(status.name)
  return html`
    <div class="field"><span>Account</span>
      <div class=${`card saved${fine ? '' : ' off'}`}>
        <span><${Icon} name=${fine ? 'check' : 'leaf'} size=${18} width=${2.4} /></span>
        <span><b>${user.email}</b><small role="status">${status.name === 'busy' ? 'Saving' : fine ? (status.at ? ago(status.at) : 'Signed in') : status.text}</small></span>
      </div>
      ${wrong && html`<p class="note" role="alert">${wrong}</p>`}
      <button type="button" class="btn quiet" disabled=${busy} onClick=${out}><${Words}>${busy ? 'Signing out' : sure ? 'Tap again. Your plant stays in the account' : 'Sign out'}<//></button>
    </div>`
}

/** Sign in, make an account, or set a new password with a code by email. */
export function AccountForm({ hasPlant, onDone }) {
  const cloud = Cloud.useCloud()
  const [mode, setMode] = useState(hasPlant && !cloud.ended ? 'up' : 'in')
  const [email, setEmail] = useState(cloud.email)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState('')
  const to = (m) => { setMode(m); setWrong(''); setCode(''); setPassword('') }
  const ok = /\S+@\S+\.\S+/.test(email) && (mode === 'ask' || (mode === 'in' ? password : password.length >= 8)) && (mode !== 'reset' || code.trim())
  const go = async (e) => {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true)
    setWrong('')
    try {
      if (mode === 'ask') { await Cloud.sendCode(email); to('reset') } else {
        await (mode === 'in' ? Cloud.signIn(email, password) : mode === 'up' ? Cloud.signUp(email, password) : Cloud.newPassword(email, code, password))
        onDone()
        return
      }
    } catch (x) { setWrong(x.message || 'That didn’t work. Try again.') }
    setBusy(false)
  }
  const lead = {
    up: 'Your plant is saved as you go, and signing in on another phone brings it there.',
    in: hasPlant ? 'New days will be saved to your account again.' : 'Your plant comes to this phone.',
    ask: 'We’ll email you a code to set a new password.',
    reset: `If there’s an account for ${email.trim()}, a code is on its way. It can land in junk mail.`,
  }[mode]
  return html`
    <form class="form" onSubmit=${go}>
      <p class="lead">${lead}</p>
      ${mode !== 'reset' && html`<label class="field"><span>Email</span><input type="email" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" enterkeyhint="next" value=${email} onInput=${(e) => setEmail(e.currentTarget.value)} /></label>`}
      ${mode === 'reset' && html`<label class="field"><span>Code from the email</span><input type="text" inputmode="numeric" autocomplete="one-time-code" value=${code} onInput=${(e) => setCode(e.currentTarget.value)} /></label>`}
      ${mode !== 'ask' && html`<label class="field"><span>${mode === 'reset' ? 'New password' : 'Password'}</span><input type="password" name="password" key=${mode} autocomplete=${mode === 'in' ? 'current-password' : 'new-password'} enterkeyhint="done" placeholder=${mode === 'in' ? '' : 'At least 8 characters'} value=${password} onInput=${(e) => setPassword(e.currentTarget.value)} /></label>`}
      ${wrong && html`<p class="wrong" role="alert">${wrong}</p>`}
      <button type="submit" class="btn" disabled=${!ok || busy}>${busy ? 'One moment' : { up: 'Create my account', in: 'Sign in', ask: 'Email me a code', reset: 'Save and sign in' }[mode]}</button>
      <button type="button" class="link switch" onClick=${() => to(mode === 'up' ? 'in' : mode === 'in' ? 'up' : 'in')}>${mode === 'up' ? 'I already have an account' : mode === 'in' ? 'I’m new here' : 'Back to signing in'}</button>
      ${mode === 'in' && html`<button type="button" class="link switch" onClick=${() => to('ask')}>Forgot your password?</button>`}
      ${mode === 'up' && html`<p class="note">Only you can open your plant in the app. Whoever runs the app can see what is saved in its database.</p>`}
    </form>`
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
/** This phone and the account each have a plant of their own. One is kept. */
export function Choice({ mine, theirs, onPick }) {
  const card = (which, name, s) => html`
    <button type="button" class="card" onClick=${() => onPick(which)}>
      <${Scene} small g=${S.growth(s)} flowers=${S.onPlant(s)} label="" />
      <span><b>${name}</b><small>${S.wholeDays(s)} day streak, ${plural(S.collected(s).size, 'flower')} found</small></span>
    </button>`
  return html`
    <${Sheet} title="Which plant do you want to keep?" fixed>
      <p class="lead">Your account already has one. The other goes, but its flowers join your collection.</p>
      <div class="picks">${card('account', 'The one in my account', theirs)}${card('phone', 'The one on this phone', mine)}</div>
    <//>`
}
