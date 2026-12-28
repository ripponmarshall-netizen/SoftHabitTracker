# Soft Habits

A quiet daily habit tracker with a plant that grows as you go. Two pages:

- **Today**: the day's list. Each tick waters the plant.
- **Plant**: the plant fills the screen, with your numbers under it.

You choose how long the plant takes to bloom (30 to 75 days) and how you track:

| Tracking | A full day of growth is |
| --- | --- |
| Soft | half of the day's list |
| Medium | three quarters of it |
| Hard | all of it |

Every tick adds some growth on all three. Miss a day and the plant waits: it never shrinks, wilts or dies, so the finish just moves. Reaching the day's goal adds plant food.

## Running it

Plain files, no build step. GitHub Pages serves the `main` branch as it is, so merging publishes. To try it on a computer: `npx serve .`, then open the address it prints. Tests: `node --test`.

## Where things are kept

Everything is saved in the browser on that phone and nowhere else. Settings has a backup to copy or save as a file, and brings one back. On an iPhone, add it to the Home Screen: Safari can clear a website's data after about a week without a visit.

There is no account, no server and no reminder yet.

## Files

| File | What it does |
| --- | --- |
| `src/store.js` | The state and every change to it. Growth is worked out here. |
| `src/plant.js` | The plant, drawn from one number between 0 and 1. |
| `src/scene.js` | Moves the plant, pours the water, drops the food. |
| `src/today.js`, `src/garden.js` | The two pages. |
| `src/setup.js` | First-time questions and the habit form. |
| `src/app.js` | Saving, sheets and moving between pages. |
| `src/theme.css`, `src/app.css` | Colours and type, then the screens. |

Fonts: Urbanist and Caveat (SIL Open Font License). Preact (MIT) and htm (Apache 2.0) are in `vendor/`.
