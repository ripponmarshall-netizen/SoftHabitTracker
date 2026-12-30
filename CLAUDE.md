# Notes for working on Soft Habits

A solo habit tracker with a growing plant. The owner builds from an iPhone, so keep it to plain files with no build step. `main` is live on GitHub Pages: open a pull request and let the owner merge.

- **Only hard resets.** On soft and medium a missed day adds nothing and takes nothing. On hard a day that isn't finished starts the streak and the plant again, and set-up says so before anyone picks it. Collected flowers are never taken away. No red, no wilting, no blame in the wording. `tests/store.test.js` guards this, including when habits, level or length change part-way.
- **A planned pause** (`pauses`, up to 30 days) takes its days off the list, so none can be a miss, on hard too. It can start today or later, never in the past. If two phones change it, the longer one stays.
- **Times a day.** A habit with `times` above 1 keeps a count in the day's `counts`. Only the last one ticks it, so goals, streaks and flowers work as they always did.
- **The plant is the streak.** It counts full days of growth. A random flower opens on it every seven (`BLOOM_EVERY`), and joins the collection.
- **Old saves must keep working.** `clean()` in `src/store.js` upgrades them. Misses on hard count only from `strictFrom`, so an update can never reset a plant.
- **The phone's copy comes first.** Everything works signed out and offline. `src/cloud.js` only ever saves over the revision it last saw, and puts copies together with `merge()` when another phone got there first. An empty or barely started plant never replaces one in the account. `tests/cloud.test.js` guards this.
- **A new field in the state** needs a place in `clean()` and in `merge()`. If older versions would lose it, raise `VERSION` in `store.js`: `take()` then stops an older app from saving over it.
- **The database** changes only through `neon/schema.sql`, with row level security on every table and no direct writes. Refresh the Data API's schema cache after a change. The addresses in `cloud.js` are public; never commit a key or password.
- **A new file in `src/`** goes in the list in `sw.js`. A test checks it.
- **No food, weight or exercise targets**, in ideas or in copy. Water is counted in glasses the person picks, never in health advice.
- **How it works** (`src/welcome.js`) shows the real pages, drawn small with a made-up plant. Keep it to three screens with one short line each, and never save its made-up plant.
- **Two pages.** Anything else goes in a sheet.
- **Look:** cream paper, charcoal, one warm accent, green only from the plant. Minimal and not too girly. Handwriting is for short asides.
- **The plant** (`src/plant.js`) is a pure function of growth. `parts(g)` must return the same keys in the same order for every `g`; the drawing is built once and only its attributes change. One clock in `src/scene.js` drives the plant, the water and the wind, and honours reduced motion.
- **Depth:** the light comes from the upper left. Roundness is gradients and a few still shapes, not filters, because the plant is redrawn many times a second. Leaves and flowers roll and trail when they move; a touch pushes the plant and it springs back. Lively, never busy.
- **Water** (`src/water.js`) is one WebGL shader with no imports. Mimi uses the same file, so keep anything about this app out of it. It must stay readable under text, join quick taps into one pour, draw a still picture for reduced motion, and return null where it can't run (`src/drink.js` then shows a plain fill).
- **Moves** (`src/motion.js`, and "Moves" in `app.css`) are adapted from the free set of transitions.dev, so this app, Mimi and the TV tracker feel related. Keep its timings: about 250ms in place, 400 and 250 for a sheet, 150 for words. No blur, nothing from its Pro set, and never its files as they are. Something that comes or goes in the page uses `Fold` or `Rows`, a number uses `Num`, changing words use `Words`. These never play just because a page opened.
- **Flowers** (`src/flowers.js`) are drawn within about 50 units of their centre. Keep every id once used: saves refer to them.
- **Days** are the phone's local calendar days, never UTC.
- **Dark mode** colours appear twice in `theme.css`. Keep the two blocks identical. Text needs at least 4.5:1.
- British English in anything a person reads.
- Run `node --test` before pushing.
