# Soft Habits

A quiet daily habit tracker. One plant shows your streak, and a random flower opens on it every seven full days. Two pages:

- **Today**: the day's list. Each tick waters the plant.
- **Plant**: the plant fills the screen, with your flowers and numbers under it.

You choose how long the streak is (30 to 75 days) and how you track:

| Tracking | A full day is | A missed day |
| --- | --- | --- |
| Soft | half of the day's list | pauses the streak |
| Medium | three quarters of it | pauses the streak |
| Hard | all of it | starts the streak and the plant again |

Collected flowers are kept whatever happens. There are 30 to find, picked at random, and ones you haven't got yet come first. On hard, ticking a day you did finish but forgot to mark brings the streak back. A day with nothing on the list is never a miss, and neither is today until it is over.

## Running it

Plain files, no build step. GitHub Pages serves the `main` branch as it is, so merging publishes. To try it on a computer: `npx serve .`, then open the address it prints. Tests: `node --test`.

## Where things are kept

Everything is saved in the browser on that phone and nowhere else. Settings has a backup to copy or save as a file, and brings one back. On an iPhone, add it to the Home Screen: Safari can clear a website's data after about a week without a visit.

There is no account, no server and no reminder yet.

## Files

| File | What it does |
| --- | --- |
| `src/store.js` | The state and every change to it: ticks, streak, resets and flowers. |
| `src/flowers.js` | The 30 flowers, drawn in code. |
| `src/plant.js` | The plant, drawn from one number between 0 and 1. |
| `src/pour.js` | The watering can, drops and plant food. |
| `src/scene.js` | Sky, sun and pot, and everything that moves. |
| `src/album.js` | The flower collection, and the moment a new one opens. |
| `src/today.js`, `src/garden.js` | The two pages. |
| `src/welcome.js` | How it works: three pictures shown before set-up, and again from Settings. |
| `src/setup.js` | First-time questions and the habit form. |
| `src/app.js` | Saving, sheets and moving between pages. |
| `src/theme.css`, `src/app.css` | Colours and type, then the screens. |

Fonts: Urbanist and Caveat (SIL Open Font License). Preact (MIT) and htm (Apache 2.0) are in `vendor/`.
