import { html } from '../vendor/htm-preact.js'

// Line icons, one weight. Most are Mimi's own (loseitandloveit/src/components/ui.jsx).
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  up: 'M12 19V5M6 11l6-6 6 6',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  pair: 'M9 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM15 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  // Habits
  walk: 'M15 2.75a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM13.2 8L11 13.5M13.2 8l-3.7 1.3L7.5 12M13.2 8l2.3 2.8 3 .2M11 13.5l3 2.7-.7 4.8M11 13.5l-2.4 3.3-3.6.7',
  book: 'M12 6.8C10 5.3 7.4 4.7 4.5 5v13c2.9-.3 5.5.3 7.5 1.8 2-1.5 4.6-2.1 7.5-1.8V5c-2.9-.3-5.5.3-7.5 1.8zM12 6.8v13',
  moon: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z',
  leaf: 'M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7',
  drop: 'M12 3.5c3.2 4 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.8-6.5 6-10.5z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  music: 'M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  chat: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5z',
  house: 'M4 11l8-6.5 8 6.5M6 9.5V19h12V9.5M10 19v-5h4v5',
}
export const HABIT_ICONS = [
  ['heart', 'Heart'], ['walk', 'Walk'], ['book', 'Book'], ['leaf', 'Leaf'], ['drop', 'Water'], ['moon', 'Moon'], ['music', 'Music'], ['chat', 'Chat'], ['house', 'Home'],
]

export const Icon = ({ name, size = 22, width = 1.6, solid = false }) => html`
  <svg viewBox="0 0 24 24" width=${size} height=${size} fill=${solid ? 'currentColor' : 'none'} stroke="currentColor"
    stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${PATHS[name] || PATHS.heart} /></svg>`

// Faces sit in the middle of a flower: eyes, then mouth.
const FACES = {
  good: 'M8.2 10.6c.3-.8.8-1.1 1.3-1.1s1 .3 1.3 1.1M13.2 10.6c.3-.8.8-1.1 1.3-1.1s1 .3 1.3 1.1M8.6 13.4c.7 1.8 1.9 2.7 3.4 2.7s2.7-.9 3.4-2.7',
  okay: 'M9.4 10v.7M14.6 10v.7M9 14c.8.9 1.8 1.3 3 1.3s2.2-.4 3-1.3',
  rough: 'M9.4 10v.7M14.6 10v.7M9.3 15c.8-.6 1.7-.9 2.7-.9s1.9.3 2.7.9',
  resting: 'M8.2 10.3c.3.7.8 1 1.3 1s1-.3 1.3-1M13.2 10.3c.3.7.8 1 1.3 1s1-.3 1.3-1M10.4 14.6c.5.4 1 .5 1.6.5s1.1-.1 1.6-.5',
}
export const Face = ({ mood, size = 24, width = 1.3 }) => html`
  <svg class="face" viewBox="5 5 14 14" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width=${width}
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${FACES[mood]} /></svg>`

/** One person's flower: a pale bud until they check in, then full colour with a face. */
export const Flower = ({ mood, who, waiting }) => html`
  <span class=${`flower ${who}${mood ? ' open' : ''}`}>
    <span class="flower-petals" />
    <span class="flower-heart">${mood ? html`<${Face} mood=${mood} size=${54} />` : waiting ? html`<${Icon} name="plus" size=${26} width=${2} />` : null}</span>
  </span>`
