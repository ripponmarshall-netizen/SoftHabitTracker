# Notes for Claude Code sessions

- The owner builds from an iPhone with no terminal. Keep it plain files with no build step.
- British English in the app. Local calendar days, never UTC.
- Keep it minimal: the main screen holds the two flowers, my day and my friend's day. Anything else goes in a sheet or on Together.
- Never add anything that marks a miss: no red, no crosses, no broken streaks, no totals that fall, no wording that guilts, in reminders and empty screens too.
- Pink is always you, periwinkle is always your friend.
- `src/theme.css` copies Mimi's Blossom tokens (repo `loseitandloveit`, `src/blossom.css`). Keep its two dark blocks identical.
- State changes go through `src/store.js`, which stays free of browser calls. Add a test in `tests/store.test.js` for each change.
- Before pushing, run `npm test`.
