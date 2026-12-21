# HOOSKRILLION

**The UVA deep-cut trivia climb.** A daily rare-answer game about the University of Virginia and Charlottesville, in the style of [Krillion](https://krillion.io) and [Berkrillion](https://berkrillion.com).

You get 7 prompts with 25 seconds each. Name something that fits, like "Name a UVA secret society." Every answer counts, but rarer valid answers score more. Each point lifts your Hoo up the Rotunda, and 700 points reaches the top of the 77 ft dome.

> Unofficial fan game, not affiliated with the University of Virginia.

## How it plays

- **One scored climb per person per day.** Everyone gets the same 7 prompts, picked by a seeded shuffle of the date.
- **Keep guessing.** An answer that isn't on the list gets "Try again" while the clock keeps running. Close spellings autocorrect to the nearest answer ("lemon grass" → Lemongrass), and a unique partial name works ("usher" → The Fall of the House of Usher).
- **No spoilers mid-game.** After each prompt you only see your own tier. The full answer key for every prompt unlocks after your seventh answer.
- **Share** a spoiler-free result grid, or play a practice set at any time.

### Tiers

| Tier | Points | Color |
| --- | --- | --- |
| One in a Hooskrillion (the single daily gem) | 100 | `#ffd166` gold |
| Seven Society | 85 | `#9d7bff` purple |
| Lawnie | 60 | `#ff5252` red |
| Tour Guide | 30 | `#4de3ff` cyan |
| First-year | 10 | `#8fa3c4` gray-blue |

The colors match Krillion's tiers (Plankton, Schooler, Rare, Deep Cut, One in a Krillion). Each tier shows the same line of text every time.

## Project layout

```
index.html            page markup and the Rotunda night scene (SVG)
css/style.css         all styles
js/tiers.js           tier names, points, colors, fixed per-tier text
js/answers.js         answer-bank format and the locked prompt order
js/data/*.js          the 19 prompts and their 676 accepted answers
js/util.js            DOM helper
js/match.js           exact / autocorrect / partial matching
js/daily.js           puzzle number and the seeded daily pick
js/storage.js         localStorage that never throws
js/safety.js          player-name filter
js/scene.js           stars, colonnades and the climbing owl
js/leaderboard.js     shared daily leaderboard (verified entries)
js/game.js            clock, retries, reveal, results and answer key
js/main.js            start-up wiring
scripts/build.mjs     inlines everything into dist/index.html
tests/                node:test suites (bank, matching, daily picks, safety)
```

The scripts are plain classic scripts loaded in order, with no framework, bundler or dependencies.

## Run it

```sh
npm start          # serves the folder at http://localhost:8080 (any static server works)
npm test           # 16 tests: bank integrity, matching, daily picks, name safety
npm run build      # writes dist/index.html, a single self-contained file
```

`dist/index.html` is the single-file version the hosted artifact runs. Rebuild it after any change.

## Editing the answer bank

Prompts live in `js/data/*.js`. Each entry looks like this:

```js
{id:'soc', q:'Name a UVA secret society (past or present)', strip:['society','the','of'],
 a:`Seven Society|1|7 society|sevens;IMP Society|1|imps;...;Dedils|6`}
```

- `a` is a list of `Answer|tier|alias|alias`, separated by `;`. Tiers run from 1 (most common) to 5 (deepest), and 6 marks the single gem. A prompt must have exactly one gem.
- `strip` lists filler words to ignore when matching. `tight: true` makes autocorrect stricter, for lists of near-identical names. `no` lists inputs that must never match.
- **Never rename an `id` or reorder `PROMPT_ORDER`** in `js/answers.js`. Doing either reshuffles every future day and breaks scores already posted today. Add new prompts to the end of `PROMPT_ORDER`.
- Run `npm test` afterwards. It catches a missing or extra gem, duplicate answers, aliases that point at two answers, and a changed prompt order.

## Safety

- **Names.** Names are cleaned of invisible and control characters, limited to 2–20 letters, numbers and `. ' _ -`, and checked for profanity and slurs, including leetspeak and spaced-out spellings. Links, phone numbers and reserved names like "Admin" or "UVA Official" are rejected too. Names are checked again whenever they're displayed, so an unsafe name shows as "Anonymous Hoo." Ordinary names that contain a blocked word as part of a longer word (Hancock, Dickinson, Essex) still pass.
- **Leaderboard.**
  - Each signed-in person gets one document (`plays/{self}`) and nobody can write anyone else's.
  - Every entry is re-scored from its saved answers before it shows, so a hand-edited score is hidden.
  - The owner can remove entries.
  - Everything is written to the page with `textContent`, never as HTML.
- **Fair play.**
  - One scored climb per account per day, enforced through the leaderboard and not just the browser.
  - The 25-second clock survives a page reload.
  - There's a short cooldown after each wrong guess.
- **Known limit.** The game runs entirely in the browser, so the answer list ships with the page. The measures above keep the leaderboard honest, but they can't hide the answers from someone who reads the source.

The shared leaderboard and account features use the Claude artifact runtime (`claude.use("db")` and `claude.use("user")`). On any other host those resolve to nothing, so the game still runs and keeps scores on the device.

## Credits

The game format comes from Krillion, and the college-theme idea from Berkrillion. The answer lists were checked against UVA, City of Charlottesville and reference sources in December 2026. If a real answer gets rejected, open an issue.
