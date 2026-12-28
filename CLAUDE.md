# Notes for working on Soft Habits

A solo habit tracker with a growing plant. The owner builds from an iPhone, so keep it to plain files with no build step. `main` is live on GitHub Pages: open a pull request and let the owner merge.

- **Never punish.** A missed day adds nothing and takes nothing. No resetting streaks, no red, no wilting. Only undoing a tick can make the plant smaller. `tests/store.test.js` guards this, including when habits, level or length change part-way.
- **No food, weight or exercise targets**, in ideas or in copy.
- **Two pages.** Anything else goes in a sheet.
- **Look:** cream paper, charcoal, one warm accent, green only from the plant. Minimal and not too girly. Handwriting is for short asides.
- **The plant** (`src/plant.js`) is a pure function of growth. `parts(g)` must return the same keys in the same order for every `g`; the drawing is built once and only its attributes change.
- **Days** are the phone's local calendar days, never UTC.
- **Dark mode** colours appear twice in `theme.css`. Keep the two blocks identical. Text needs at least 4.5:1.
- British English in anything a person reads.
- Run `node --test` before pushing.
