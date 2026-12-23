# The answer bank

The real answers aren't in this repo. They live in the game's Cloudflare D1 database (table `bank`), so
reading the code can't spoil a day. The server loads them on first use and refreshes every 10 minutes.

- **Tests and local runs** use a made-up sample bank, `tests/fixtures/sample-bank.mjs`. `npm run seed:local`
  loads it into the local database. If `private/bank.json` exists (the owner's copy, ignored by git), the
  tests and the local seed use that instead.
- **Adding or editing prompts:** edit `private/bank.json`, then `npm run bank:sql [ids…]` prints SQL to paste
  into the D1 console (Cloudflare dashboard → Storage & databases → D1 → hooskrillion → Console). It
  validates first: every prompt needs exactly one tier-6 answer (the day's hidden gem), and no alias may
  match two answers. The live game picks changes up within 10 minutes, with no deploy.
- **Never rename, reorder or remove a prompt.** Saved days refer to prompts by id; add new ones at the end.
- **Scheduling:** the server picks each day's 7 the first time that day is played and saves them, so new
  prompts never change a day already underway. A prompt sits out at least 5 days after it's used, and
  related prompts (the two Dave Matthews Band ones, say) never share a day.

Format of one prompt: `{ id, q, strip, a, lvl?, g?, tight?, no? }`, where `a` is `Name|tier|alias|alias;Name|tier;…`
with bank tiers 1–6 (1–3 common, 4–5 rare, 6 the gem). `lvl` is 1 (easy), 2 (medium, the default) or 3 (hard):
every day gets at least three easy prompts, at most one hard one, and opens on an easy one. Prompts with the same `g`
(group) never share a day. See `js/answers.js` for the full format.
