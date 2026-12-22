# HOOSKRILLION

### [▶ Play HOOSKRILLION](https://hooskrillion.pages.dev/)

The UVA deep-cut trivia climb: give the rarest valid answer to 7 daily UVA prompts, 25 seconds each.

## How it works

- One game a day: everyone gets the same 7 prompts, with a new set at midnight. Rarer valid answers score more, and 700 points reaches the top of the Rotunda.
- Tiers: First-year 10 · Tour Guide 30 · Lawnie 60 · Seven Society 85 · One in a Hooskrillion 100.
- Close spellings autocorrect, and every accepted answer is revealed after your seventh answer.

## Development

```sh
npm install
npm run dev      # the full site and game server at http://localhost:8788
npm test         # answer bank, matching, daily picks, name filter, server and attack cases
```

Runs on Cloudflare Pages: static files from `dist/`, the game server in `functions/` and `server/`, scores in D1. Every push to `main` deploys. Answers and scoring stay on the server; see [SECURITY.md](SECURITY.md).

Prompts live in `js/data/*.js` (53 so far). To add one, push it in a data file and append its `id` to `PROMPT_ORDER`; never rename or remove an existing `id`. The server picks each day's 7 the first time that day is played and saves them, so new prompts never change a day already underway, and a prompt sits out at least 5 days after it's used.

Unofficial fan game, not affiliated with the University of Virginia. Inspired by [Krillion](https://krillion.io) and [Berkrillion](https://berkrillion.com).
