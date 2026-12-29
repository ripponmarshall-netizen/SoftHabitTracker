import { html } from '../vendor/htm-preact.js'

// Line icons, one weight.
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  down: 'M6 9.5l6 6 6-6',
  back: 'M14.5 6l-6 6 6 6',
  list: 'M4 6.5l1.6 1.6L8.5 5M4 14.5l1.6 1.6 2.9-3.1M12 7h8M12 15h8',
  sprout: 'M12 20v-8M12 12c0-4-3-6.5-8-6.5C4 9.5 7 12 12 12zM12 14c0-3.5 2.8-5.5 8-5.5 0 3.5-3 5.5-8 5.5z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  sliders: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 13.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8.5 6v12M15.5 6v12',
  minus: 'M5 12h14',
  undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  // Habits
  walk: 'M15 2.75a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM13.2 8L11 13.5M13.2 8l-3.7 1.3L7.5 12M13.2 8l2.3 2.8 3 .2M11 13.5l3 2.7-.7 4.8M11 13.5l-2.4 3.3-3.6.7',
  book: 'M12 6.8C10 5.3 7.4 4.7 4.5 5v13c2.9-.3 5.5.3 7.5 1.8 2-1.5 4.6-2.1 7.5-1.8V5c-2.9-.3-5.5.3-7.5 1.8zM12 6.8v13',
  moon: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z',
  leaf: 'M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7',
  drop: 'M12 3.5c3.2 4 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.8-6.5 6-10.5z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  bed: 'M3.5 18.5v-13M3.5 15.5h17v3M20.5 15.5v-2.5a3 3 0 0 0-3-3h-7v5.5M7 9.5a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z',
  phone: 'M8 3.5h8a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19V5A1.5 1.5 0 0 1 8 3.5zM11 17.5h2',
  pen: 'M5 19l1-4L16.5 4.5l3 3L9 18zM14 7l3 3',
  home: 'M4 11.5L12 5l8 6.5M6.5 10v9.5h11V10M10.5 19.5v-5h3v5',
  chat: 'M5 5.5h14v10H11l-4 3.5v-3.5H5z',
  music: 'M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
}
export const HABIT_ICONS = [
  ['leaf', 'Leaf'], ['book', 'Book'], ['walk', 'Walk'], ['drop', 'Water'], ['moon', 'Moon'], ['bed', 'Bed'],
  ['pen', 'Pen'], ['phone', 'Phone'], ['home', 'Home'], ['chat', 'Talk'], ['music', 'Music'], ['heart', 'Heart'],
]

export const Icon = ({ name, size = 22, width = 1.6, solid = false }) => html`
  <svg viewBox="0 0 24 24" width=${size} height=${size} fill=${solid ? 'currentColor' : 'none'} stroke="currentColor"
    stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${PATHS[name] || PATHS.heart} /></svg>`

