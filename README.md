# HOOSKRILLION

### [▶ Play HOOSKRILLION](https://aarivg.github.io/hooskrillion/)

The UVA deep-cut trivia climb: give the rarest valid answer to 7 daily UVA prompts, 25 seconds each.

## How it works

- One game a day: everyone gets the same 7 prompts, with a new set at midnight. Rarer valid answers score more, and 700 points reaches the top of the Rotunda.
- Tiers: First-year 10 · Tour Guide 30 · Lawnie 60 · Seven Society 85 · One in a Hooskrillion 100.
- Close spellings autocorrect, and every accepted answer is revealed after your seventh answer.

## Stats

Daily page views, unique visitors and climbs (`climb-start` / `climb-finish`) are on the [GoatCounter dashboard](https://hooskrillion.goatcounter.com). It uses no cookies and collects no personal data, and only the public site is counted.

## Development

```sh
npm start        # serve locally at http://localhost:8080
npm test         # answer bank, matching, daily picks, name filter
npm run build    # single-file dist/ (deployed to GitHub Pages on every push to main)
```

Prompts live in `js/data/*.js`. Never rename a prompt `id` or reorder `PROMPT_ORDER`, because that reshuffles every day's prompts.

Unofficial fan game, not affiliated with the University of Virginia. Inspired by [Krillion](https://krillion.io) and [Berkrillion](https://berkrillion.com).
