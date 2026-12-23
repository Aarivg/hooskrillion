<p align="center">
  <a href="https://hooskrillion.pages.dev/"><img src="assets/og.png" alt="HOOSKRILLION: the Rotunda at night in pixel art" width="720"></a>
</p>

<h3 align="center"><a href="https://hooskrillion.pages.dev/">▶ Play HOOSKRILLION</a></h3>

<p align="center">The UVA deep-cut trivia climb: give the rarest valid answer to 7 daily UVA prompts, 25 seconds each.</p>

<p align="center">
  <a href="https://hooskrillion.pages.dev/"><img src="https://img.shields.io/badge/play-hooskrillion.pages.dev-f28a24?style=flat-square" alt="Play"></a>
  <a href="https://github.com/Aarivg/hooskrillion/actions/workflows/ci.yml"><img src="https://github.com/Aarivg/hooskrillion/actions/workflows/ci.yml/badge.svg" alt="Tests"></a>
  <img src="https://img.shields.io/badge/Cloudflare-Pages%20%2B%20D1-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Pages and D1">
  <img src="https://img.shields.io/badge/Wahoowa-UVA%20fan%20game-232D4B?style=flat-square" alt="UVA fan game">
</p>

<p align="center"><img src="docs/play.gif" alt="A climb: a typo autocorrects to the day's hidden gem, then the climb meter rises" width="720"></p>

## How it works

- One game a day: everyone gets the same 7 prompts, with a new set at midnight Charlottesville time. Rarer valid answers climb higher, and 700 points reaches the top of the Rotunda.
- ⬜ First-year 10 · 🟦 Tour Guide 30 · 🟥 Lawnie 60 · 🟪 Seven Society 85 · 🟨 One in a Hooskrillion 100
- Close spellings autocorrect. After your seventh answer you see every accepted answer and what share of today's climbers gave each one.
- Start a group board for your hall, club or group chat, replay past days in practice mode, and add it to your home screen.

## Built with

Vanilla JS and a hand-drawn canvas scene, on Cloudflare Pages Functions and D1. The server holds the answers, the clock and the score, so nothing a player sends can change a result: answers never reach the browser before the climb ends, every guess is scored server-side against a 25-second server clock, and starting a climb takes a proof of work. Details in [SECURITY.md](SECURITY.md).

## Development

```sh
npm install
npm run seed:local   # made-up sample prompts in the local database
npm run dev          # the site and game server at http://localhost:8788
npm test             # matching, scheduling, name filter, server and attack cases
```

Every push to `main` deploys. The real answers live in the database, not this repo; see [docs/answer-bank.md](docs/answer-bank.md).

---

<p align="center"><sub>Built by <a href="https://github.com/AarivG">Aariv Gupta</a> · UVA McIntire '29 · Unofficial fan game, not affiliated with the University of Virginia · Inspired by <a href="https://krillion.io">Krillion</a> and <a href="https://berkrillion.com">Berkrillion</a></sub></p>
