# SoftHabitTracker

A soft daily check-in for two friends. Each keeps a short list of things they'd like to do, says how the day is going, and can see how the other is doing. "Soft Habits" is a working name.

**Where it stands:** this is the look only, running on made-up people (Simone and Kerry). There are no accounts, nothing is sent, and what you tap is kept on your own phone for the day. Sign-in, pairing, real notes and notifications come next, with Neon.

## What it promises

- **Nothing counts against you.** There are no streaks to break, no missed marks, and no totals that fall. "Days together" only goes up.
- **A smaller version counts.** So does deciding "not today".
- **You choose what your friend sees,** habit by habit, with nothing chosen for you.
- **Taking a break is one tap.** Your friend sees only that you're resting.

## How it's built

Plain files with no build step, so it can go straight on GitHub Pages.

| File | What it does |
|---|---|
| `index.html` | The page |
| `src/app.js` | The screens |
| `src/ui.js`, `src/icons.js` | Panels, switches, flowers, faces and icons |
| `src/store.js` | What the app knows and every way to change it (tested) |
| `src/demo.js` | The made-up people. Goes when Neon arrives |
| `src/theme.css` | Colours, type and shapes, copied from Mimi's Blossom look |
| `src/app.css` | Layout and components |
| `vendor/` | Preact and htm in one file |

Run the tests with `npm test`. For checking screens, the page takes `?scene=morning`, `both`, `quiet`, `break` or `new`, plus `&tab=together`, `&theme=dark` and `&sheet=checkin`, `note`, `add`, `habit` or `me`.

Urbanist is under the SIL Open Font License (`assets/fonts`). Preact is MIT and htm is Apache 2.0 (`vendor`).
