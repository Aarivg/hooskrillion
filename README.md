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

Prompts live in `js/data/*.js`. Never rename a prompt `id` or reorder `PROMPT_ORDER`, because that reshuffles every day's prompts.

Unofficial fan game, not affiliated with the University of Virginia. Inspired by [Krillion](https://krillion.io) and [Berkrillion](https://berkrillion.com).
