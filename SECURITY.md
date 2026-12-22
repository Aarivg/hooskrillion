# Security

## How a climb is protected

- **Answers stay on the server.** They live in the Cloudflare database, not in this repo, and the browser bundle has no answer bank (the build fails if one slips in). A prompt's text is sent only when its clock starts, and the full answer key only after the seventh answer.
- **The server scores everything.** Each answer is matched and scored server-side. The browser never sends a score, so there is nothing to forge.
- **The server keeps the clock.** Each prompt has a 25-second deadline plus 1.5 s for network lag. Late answers are misses, and reloading the page doesn't stop the clock.
- **One climb per browser per day.** A random 256-bit id lives in an `HttpOnly; Secure; SameSite=Strict` `__Host-` cookie that scripts can't read. The database stores only a hash of it. Each step is a compare-and-swap on (day, device, prompt), so replays and racing requests can't count twice.
- **Flood protection.** Starting a climb needs a single-use proof-of-work (a second or two on a phone). New climbs are capped per network per hour (set high, because campus Wi-Fi shares addresses). Wrong guesses are rate limited on the server.
- **Requests.** Moves are accepted only as same-origin JSON POSTs with small bodies, which blocks CSRF and cross-site posts. Responses are `no-store`.
- **Names.** The profanity, slur, link and reserved-name filter runs again on the server.
- **Page hardening.** Strict CSP (no inline scripts, no outside scripts except GoatCounter), `frame-ancestors 'none'`, HSTS, `nosniff`, COOP/CORP and a locked-down Permissions-Policy.
- **No admin endpoint.** Moderation happens in the Cloudflare dashboard, so there's no admin login to attack.

## Known limit

Without accounts, one person can climb again in a private window or on another device. Everything above still applies to each climb. Players who want to cheat this way have to finish a climb first to see the answer key.

## Moderating the leaderboard

Cloudflare dashboard → Storage & Databases → D1 → `hooskrillion` → Console:

```sql
-- today's board
SELECT name, score, net, datetime(finished/1000,'unixepoch') FROM plays WHERE day = date('now','-5 hours') AND done = 1 ORDER BY score DESC;
-- hide one entry
UPDATE plays SET hidden = 1 WHERE day = '2026-12-21' AND name = 'Bad Name';
-- ban that browser from future climbs and from the board
INSERT INTO banned (dev, note) SELECT dev, 'reason' FROM plays WHERE day = '2026-12-21' AND name = 'Bad Name';
```

Players can report a missing answer after they finish (up to 10 a day each). Review them with:

```sql
SELECT day, prompt, text, COUNT(*) AS reports FROM suggestions GROUP BY prompt, lower(text) ORDER BY reports DESC;
```

If one is right, add it to the prompt's list in `js/data/` and push; it counts from the next deploy.

`net` is a short per-day hash of the player's network. Many entries sharing one `net` on the same day can mean one person replaying.

## Reporting

Email aarivg@gmail.com.
