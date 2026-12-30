# Soft Habits

A quiet daily habit tracker. One plant shows your streak, and a random flower opens on it every seven full days. Two pages:

- **Today**: the day's list. Each tick waters the plant. A habit can ask for several times a day, and "Drink water" opens a page of water that rises with each glass.
- **Plant**: the plant fills the screen, with your flowers and numbers under it.

You choose how long the streak is (30 to 75 days) and how you track:

| Tracking | A full day is | A missed day |
| --- | --- | --- |
| Soft | half of the day's list | pauses the streak |
| Medium | three quarters of it | pauses the streak |
| Hard | all of it | starts the streak and the plant again |

Collected flowers are kept whatever happens. There are 30 to find, picked at random, and ones you haven't got yet come first. On hard, ticking a day you did finish but forgot to mark brings the streak back. A day with nothing on the list is never a miss, and neither is today until it is over.

A habit with several times a day counts once the last one is done. For illness, travel or a rest, plan a pause in Settings, for up to 30 days: the list is put away and no day counts as missed, on hard too. It can start today or later, but can't reach back over a day already missed.

## Running it

Plain files, no build step. GitHub Pages serves the `main` branch as it is, so merging publishes. To try it on a computer: `npx serve .`, then open the address it prints. Tests: `node --test`.

## Where things are kept

On the phone first, so the app opens and works with no signal and no account. Sign in from Settings and the same plant is also kept in an account on Neon:

- Signing in on another phone brings the plant there. Changes made on both, even with no signal, are put together. If a phone and the account hold two different plants, the app asks which to keep, and the flowers of both stay.
- An empty phone never replaces a plant in the account.
- Neon also keeps how each account stood on the last 30 days it was used (`garden_copies`).
- Signing out takes the plant off that phone, but only once the account has all of it.
- Each account can only read its own plant. Whoever owns the Neon project can see everything in it.

On an iPhone, staying signed in needs iOS 26.2 or later. Add the app to the Home Screen first and sign in there, because Safari and the Home Screen app keep separate storage. Settings also has a backup to copy or save as a file.

### Neon

`neon/schema.sql` is the whole database: run it once on a project with Neon Auth and the Data API on. The two addresses in `src/cloud.js` are public by design. Nothing secret belongs in this repository. In Neon Auth, the site's address must be a trusted domain. To stop new accounts, turn off sign-ups there.

There are no reminders yet.

## Files

| File | What it does |
| --- | --- |
| `src/store.js` | The state and every change to it: ticks, streak, resets and flowers. |
| `src/flowers.js` | The 30 flowers, drawn in code. |
| `src/plant.js` | The plant, drawn from one number between 0 and 1. |
| `src/pour.js` | The watering can, drops and plant food. |
| `src/water.js` | The body of water, drawn by the phone's graphics chip. Needs nothing else, so other apps can use it. |
| `src/drink.js` | The water page: glasses, a bottle and undo. |
| `src/pause.js` | Planning a pause, and what Today shows during one. |
| `src/scene.js` | Sky, sun and pot, and everything that moves. |
| `src/motion.js` | The small moves: numbers, words, rows, messages. |
| `src/album.js` | The flower collection, and the moment a new one opens. |
| `src/today.js`, `src/garden.js` | The two pages. |
| `src/welcome.js` | How it works: three pictures shown before set-up, and again from Settings. |
| `src/cloud.js` | Sign-in and saving to Neon. |
| `src/merge.js` | Puts two copies of a plant together. |
| `src/account.js` | The account in Settings, signing in, and choosing between two plants. |
| `src/setup.js` | First-time questions and the habit form. |
| `src/app.js` | Saving, sheets and moving between pages. |
| `sw.js` | Lets the app open with no signal. |
| `neon/schema.sql` | The database. |
| `src/theme.css`, `src/app.css` | Colours and type, then the screens. |

Fonts: Urbanist and Caveat (SIL Open Font License). Preact (MIT) and htm (Apache 2.0) are in `vendor/`. The small moves are adapted from the free motions of [transitions.dev](https://transitions.dev) by Jakub Antalik.
