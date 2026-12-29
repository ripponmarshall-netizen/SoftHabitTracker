# Notes for working on Soft Habits

A solo habit tracker with a growing plant. The owner builds from an iPhone, so keep it to plain files with no build step. `main` is live on GitHub Pages: open a pull request and let the owner merge.

- **Only hard resets.** On soft and medium a missed day adds nothing and takes nothing. On hard a day that isn't finished starts the streak and the plant again, and set-up says so before anyone picks it. Collected flowers are never taken away. No red, no wilting, no blame in the wording. `tests/store.test.js` guards this, including when habits, level or length change part-way.
- **The plant is the streak.** It counts full days of growth. A random flower opens on it every seven (`BLOOM_EVERY`), and joins the collection.
- **Old saves must keep working.** `clean()` in `src/store.js` upgrades them. Misses on hard count only from `strictFrom`, so an update can never reset a plant.
- **The phone's copy comes first.** Everything works signed out and offline. `src/cloud.js` only ever saves over the revision it last saw, and puts copies together with `merge()` when another phone got there first. An empty or barely started plant never replaces one in the account. `tests/cloud.test.js` guards this.
- **A new field in the state** needs a place in `clean()` and in `merge()`. If older versions couldn't read it, raise `v` and the check in `take()`.
- **The database** changes only through `neon/schema.sql`, with row level security on every table and no direct writes. Refresh the Data API's schema cache after a change. The addresses in `cloud.js` are public; never commit a key or password.
- **A new file in `src/`** goes in the list in `sw.js`. A test checks it.
- **No food, weight or exercise targets**, in ideas or in copy.
- **How it works** (`src/welcome.js`) shows the real pages, drawn small with a made-up plant. Keep it to three screens with one short line each, and never save its made-up plant.
- **Two pages.** Anything else goes in a sheet.
- **Look:** cream paper, charcoal, one warm accent, green only from the plant. Minimal and not too girly. Handwriting is for short asides.
- **The plant** (`src/plant.js`) is a pure function of growth. `parts(g)` must return the same keys in the same order for every `g`; the drawing is built once and only its attributes change. One clock in `src/scene.js` drives the plant, the water and the wind, and honours reduced motion.
- **Flowers** (`src/flowers.js`) are drawn within about 50 units of their centre. Keep every id once used: saves refer to them.
- **Days** are the phone's local calendar days, never UTC.
- **Dark mode** colours appear twice in `theme.css`. Keep the two blocks identical. Text needs at least 4.5:1.
- British English in anything a person reads.
- Run `node --test` before pushing.
