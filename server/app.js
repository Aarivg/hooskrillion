/* HOOSKRILLION game server (Cloudflare Pages Functions + D1).
 *
 * The browser never sees the answer bank. It only learns a prompt when that prompt's clock starts,
 * learns whether each guess is accepted (and its tier), and gets the full answer key after its
 * seventh answer. The server keeps the clock, scores every answer, and builds the leaderboard, so
 * nothing a player sends can change a score except a valid answer typed in time.
 *
 * Defenses, in order of a request's path:
 *   POST only from this site's own origin, JSON only, small bodies only
 *   device id in an HttpOnly, Secure, SameSite=Strict __Host- cookie (stored only as a hash)
 *   proof-of-work + per-network rate limit before a climb can start (stops scripted floods)
 *   names re-checked by the server-side filter
 *   one climb per device per day; each step is a compare-and-swap on (day, device, prompt index)
 *   server-held 25 s clock with a short network grace; late answers count as misses
 *   700 ms cooldown between wrong guesses, enforced on the server
 *   hidden/banned entries are dropped from the board (moderation runs in the D1 console, so there is
 *   no admin endpoint to attack)
 */
import { TIERS, P, setBank, validPrompt, match, SAFE, planDay, LAUNCH_DAY } from './bank.gen.js';

export const CLOCK = 25000;        // ms per prompt
export const GRACE = 1500;         // network slack after the clock hits zero
export const COOL = 700;           // ms between wrong guesses
export const POW_BITS = 18;        // ~260k hashes: a second or two on a phone, a real cost to a script
// per network per hour. Generous on purpose: much of campus Wi-Fi shares a few public addresses,
// and the proof of work already makes floods expensive.
export const LIMITS = { start: 1000, challenge: 2000, group: 60, join: 300, practice: 3000, transfer: 30 };
export const GROUP = { maxOwned: 10, maxJoined: 15, maxMembers: 2000, board: 50 };
const TZ = 'America/New_York';     // the day rolls over at midnight in Charlottesville
const LAUNCH = Date.UTC(2026, 11, 21);
const COOKIE = '__Host-hk';
const MAX_BODY = 2048;

/* ---------- days ---------- */
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayKey = (ms) => dayFmt.format(new Date(ms));
export const dayNum = (day) => { const [y, m, d] = day.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - LAUNCH) / 864e5) + 1; };
const prevDay = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10); };
/* ms until the next midnight in Charlottesville */
function msToNextDay(now) {
  const today = dayKey(now);
  let lo = now, hi = now + 26 * 36e5;
  while (hi - lo > 1000) { const mid = Math.floor((lo + hi) / 2); if (dayKey(mid) === today) lo = mid; else hi = mid; }
  return hi - now;
}
/* A day's prompts (indexes into P). Picked once, saved in the days table, and read back from then on,
 * so adding prompts to the bank never changes a day that has started. */
const ORDERS = new WeakMap();   // per database, so tests (and any second binding) never share a cache
let PID = new Map();

/* The answer bank lives in the database (table bank), never in this repo. Loaded on first use and
 * refreshed every 10 minutes, so prompts added in the D1 console go live without a deploy. */
const BANK_TTL = 600000;
let bankAt = 0, bankLoad = null;
async function ensureBank(db, now) {
  if (P.length && now - bankAt < BANK_TTL) return;
  if (!bankLoad) bankLoad = (async () => {
    const { results } = await db.prepare('SELECT data FROM bank ORDER BY pos').all();
    const raw = results.map((r) => { try { return JSON.parse(r.data); } catch { return null; } });
    const bad = raw.filter((p) => !validPrompt(p)).length;
    if (bad) console.error(`bank: skipped ${bad} malformed prompt(s)`);
    if (!raw.some(validPrompt)) { if (P.length) return; throw new HttpError(503, 'no_bank'); }   // keep the old bank if a reload goes wrong
    setBank(raw);
    PID = new Map(P.map((p, i) => [p.id, i]));
    bankAt = now;
  })().finally(() => { bankLoad = null; });
  await bankLoad;
}
export async function orderFor(db, day) {
  const key = db.base || db;
  if (!ORDERS.has(key)) ORDERS.set(key, new Map());
  const ORDER = ORDERS.get(key);
  if (ORDER.has(day)) return ORDER.get(day);
  let row = await db.prepare('SELECT ids FROM days WHERE day = ?1').bind(day).first();
  if (!row) {
    const { results } = await db.prepare('SELECT ids FROM days WHERE day < ?1 ORDER BY day DESC LIMIT 21').bind(day).all();
    const ids = planDay(day, results.map((r) => JSON.parse(r.ids)));
    await db.prepare('INSERT OR IGNORE INTO days (day, ids) VALUES (?1, ?2)').bind(day, JSON.stringify(ids)).run();
    row = await db.prepare('SELECT ids FROM days WHERE day = ?1').bind(day).first();
  }
  const order = JSON.parse(row.ids).map((id) => PID.get(id)).filter((i) => i !== undefined);
  ORDER.set(day, order); if (ORDER.size > 8) ORDER.delete(ORDER.keys().next().value);
  return order;
}
const prevDayKey = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10); };

/* ---------- small helpers ---------- */
class HttpError extends Error { constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra; } }
const enc = new TextEncoder();
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const leadingZeroBits = (bytes) => { let n = 0; for (const b of bytes) { if (b === 0) { n += 8; continue; } return n + Math.clz32(b) - 24; } return n; };

const API_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
function json(data, status = 200, extra = {}) { return new Response(JSON.stringify(data), { status, headers: { ...API_HEADERS, ...extra } }); }

/* ---------- database ---------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS plays (
     day TEXT NOT NULL, dev TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', net TEXT NOT NULL DEFAULT '',
     idx INTEGER NOT NULL DEFAULT 0, deadline INTEGER NOT NULL DEFAULT 0, last_try INTEGER NOT NULL DEFAULT 0,
     picks TEXT NOT NULL DEFAULT '[]', score INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0,
     started INTEGER NOT NULL, finished INTEGER, hidden INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (day, dev))`,
  'CREATE INDEX IF NOT EXISTS plays_board ON plays (day, done, hidden, score)',
  'CREATE INDEX IF NOT EXISTS plays_dev ON plays (dev, day)',
  'CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, salt TEXT NOT NULL, exp INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS banned (dev TEXT PRIMARY KEY, note TEXT)',
  'CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, ids TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS bank (id TEXT PRIMARY KEY, pos INTEGER NOT NULL, data TEXT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, prompt TEXT NOT NULL,
     text TEXT NOT NULL, dev TEXT NOT NULL, t INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS suggestions_dev ON suggestions (dev, day)',
  'CREATE TABLE IF NOT EXISTS groups (code TEXT PRIMARY KEY, name TEXT NOT NULL, owner TEXT NOT NULL, created INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS groups_owner ON groups (owner)',
  'CREATE TABLE IF NOT EXISTS members (code TEXT NOT NULL, dev TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY (code, dev))',
  'CREATE INDEX IF NOT EXISTS members_dev ON members (dev)',
  'CREATE TABLE IF NOT EXISTS transfers (code TEXT PRIMARY KEY, token TEXT NOT NULL, exp INTEGER NOT NULL)',
];
/* Cloudflare's database occasionally drops a query (network blip, cold replica). Reads are safe to
 * repeat, so each SELECT gets up to two quick retries; writes are never repeated. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function again(fn) {
  for (let k = 0; ; k++) {
    try { return await fn(); } catch (e) { if (k >= 2) throw e; await sleep(60 * (k + 1)); }
  }
}
export function resilient(db) {
  const wrap = (sql, st) => {
    const read = /^\s*SELECT\b/i.test(sql);
    return {
      bind: (...a) => wrap(sql, st.bind(...a)),
      first: () => (read ? again(() => st.first()) : st.first()),
      all: () => (read ? again(() => st.all()) : st.all()),
      run: () => st.run(),
      raw: st,
    };
  };
  return { base: db, prepare: (sql) => wrap(sql, db.prepare(sql)), batch: (list) => db.batch(list.map((x) => x.raw || x)) };
}
const ready = new WeakMap();
function ensureSchema(db) {
  const key = db.base || db;
  if (!ready.has(key)) ready.set(key, db.batch(SCHEMA.map((s) => db.prepare(s))).catch((e) => { ready.delete(key); throw e; }));
  return ready.get(key);
}

/* fixed-window counter; returns false once k has been hit more than max times in the window */
async function allow(db, k, max, windowMs, now) {
  const row = await db.prepare(
    `INSERT INTO limits (k, n, exp) VALUES (?1, 1, ?2)
     ON CONFLICT (k) DO UPDATE SET n = CASE WHEN exp < ?3 THEN 1 ELSE n + 1 END,
                                   exp = CASE WHEN exp < ?3 THEN ?2 ELSE exp END
     RETURNING n`).bind(k, now + windowMs, now).first();
  return !row || row.n <= max;
}

const getPlay = (db, day, dev) => db.prepare('SELECT * FROM plays WHERE day = ?1 AND dev = ?2').bind(day, dev).first();

/* ---------- views sent to the browser ---------- */
const pickOut = (x) => ({ canon: x.c, tier: x.t, how: x.h, raw: x.r });
function answerKey(order) {
  return order.map((pi) => {
    const p = P[pi], tiers = [];
    for (let t = 5; t >= 1; t--) { const names = p.list.filter((e) => e.tier === t).map((e) => e.name); if (names.length) tiers.push({ t, names }); }
    return { q: p.q, tiers };
  });
}
async function stats(db, dev, today) {
  const { results } = await db.prepare('SELECT day, score, picks FROM plays WHERE dev = ?1 AND done = 1 ORDER BY day DESC LIMIT 400').bind(dev).all();
  const days = new Map(results.map((r) => [r.day, r]));
  let streak = 0, d = days.has(today) ? today : prevDay(today);
  while (days.has(d)) { streak++; d = prevDay(d); }
  let best = 0, run = 0, last = null;
  for (const k of [...days.keys()].sort()) { run = last && prevDay(k) === last ? run + 1 : 1; best = Math.max(best, run); last = k; }
  const scores = results.map((r) => r.score);
  const gems = results.reduce((a, r) => a + JSON.parse(r.picks).filter((x) => x.t === 5).length, 0);
  return { played: results.length, streak, best, avg: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    top: scores.length ? Math.max(...scores) : 0, gems };
}
/* how many of today's finished climbers gave each answer: said[i][answer] = count. Shared by everyone,
 * so it's cached for 20 s per worker. */
const SAID = new Map();
async function answerCounts(db, day, now, fresh) {
  const hit = SAID.get(day);
  if (hit && !fresh && now - hit.t < 20000) return hit.v;
  const { results } = await db.prepare(
    `SELECT CAST(j.key AS INTEGER) AS i, json_extract(j.value, '$.c') AS c, COUNT(*) AS n
     FROM plays, json_each(plays.picks) AS j
     WHERE plays.day = ?1 AND plays.done = 1 AND plays.hidden = 0 GROUP BY i, c`).bind(day).all();
  const said = Array.from({ length: 7 }, () => ({}));
  for (const r of results) if (r.c && said[r.i]) said[r.i][r.c] = r.n;
  const tot = await db.prepare('SELECT COUNT(*) AS n FROM plays WHERE day = ?1 AND done = 1 AND hidden = 0').bind(day).first();
  const v = { said, climbers: tot.n };
  SAID.set(day, { t: now, v }); if (SAID.size > 4) SAID.delete(SAID.keys().next().value);
  return v;
}

/* yesterday at a glance: its number, top three climbers and each prompt's hidden gem */
const RECAP = new Map();
async function recap(db, day, now) {
  const y = prevDayKey(day), hit = RECAP.get(y);
  if (hit && now - hit.t < 120000) return hit.v;
  const tot = await db.prepare('SELECT COUNT(*) AS n FROM plays WHERE day = ?1 AND done = 1 AND hidden = 0').bind(y).first();
  let v = { day: y, num: dayNum(y), climbers: tot.n, top: [], gems: [] };
  if (tot.n) {
    const { results } = await db.prepare(
      `SELECT name, score FROM plays WHERE day = ?1 AND done = 1 AND hidden = 0
       AND dev NOT IN (SELECT dev FROM banned) ORDER BY score DESC, finished ASC LIMIT 3`).bind(y).all();
    const gems = (await orderFor(db, y)).map((pi) => ({ q: P[pi].q, gem: P[pi].list.find((e) => e.tier === 5).name }));
    v = { ...v, top: results.map((r) => ({ name: SAFE.display(r.name), score: r.score })), gems };
  }
  RECAP.set(y, { t: now, v }); if (RECAP.size > 4) RECAP.delete(RECAP.keys().next().value);
  return v;
}

async function view(db, row, day, now, dev) {
  const order = await orderFor(db, day);
  const base = { day, num: dayNum(day), nextIn: msToNextDay(now), stats: await stats(db, dev, day) };
  if (!row) return { ...base, status: 'new' };
  const picks = JSON.parse(row.picks).map(pickOut);
  if (row.done) {
    const ahead = await db.prepare(
      `SELECT COUNT(*) AS n FROM plays WHERE day = ?1 AND done = 1 AND hidden = 0 AND score > ?2
       AND dev NOT IN (SELECT dev FROM banned)`).bind(day, row.score).first();
    const counts = await answerCounts(db, day, now, now - (row.finished || 0) < 60000);   // just finished: count yourself in
    return { ...base, status: 'done', name: row.name, score: row.score, picks, key: answerKey(order),
      prompts: order.map((pi) => P[pi].q), rank: row.hidden ? null : ahead.n + 1, ...counts };
  }
  const out = { ...base, status: 'play', name: row.name, score: row.score, picks, i: row.idx, prompt: null };
  if (row.deadline) out.prompt = { q: P[order[row.idx]].q, left: Math.max(0, row.deadline - now), clock: CLOCK };
  return out;
}

/* ---------- moves ---------- */
/* lock prompt i with pick x; a compare-and-swap so two racing requests can never both count */
async function lock(db, row, i, x, now) {
  const picks = [...JSON.parse(row.picks), x];
  const score = picks.reduce((a, p) => a + TIERS[p.t].p, 0);
  const done = picks.length >= 7 ? 1 : 0;
  const r = await db.prepare(
    `UPDATE plays SET picks = ?1, score = ?2, idx = ?3, deadline = 0, done = ?4, finished = ?5
     WHERE day = ?6 AND dev = ?7 AND idx = ?8 AND done = 0`)
    .bind(JSON.stringify(picks), score, i + 1, done, done ? now : null, row.day, row.dev, i).run();
  return r.meta.changes === 1;
}
/* a clock that ran out while nobody was asking becomes a miss */
async function settle(db, row, now) {
  if (row && !row.done && row.deadline && now > row.deadline + GRACE) {
    await lock(db, row, row.idx, { c: '', t: 0, h: 'miss', r: '' }, now);
    return getPlay(db, row.day, row.dev);
  }
  return row;
}

async function board(db, day, dev) {
  const { results } = await db.prepare(
    `SELECT dev, name, score FROM plays WHERE day = ?1 AND done = 1 AND hidden = 0
     AND dev NOT IN (SELECT dev FROM banned) ORDER BY score DESC, finished ASC LIMIT 10`).bind(day).all();
  const count = await db.prepare(
    `SELECT COUNT(*) AS n FROM plays WHERE day = ?1 AND done = 1 AND hidden = 0
     AND dev NOT IN (SELECT dev FROM banned)`).bind(day).first();
  let rank = 0, prev = null;
  const rows = results.map((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } return { rank, name: SAFE.display(r.name), score: r.score, me: r.dev === dev }; });
  return { day, num: dayNum(day), rows, count: count.n };
}

/* ---------- groups: private leaderboards with a join code ---------- */
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';                 // no 0/O or 1/I mix-ups
const newCode = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => CODE_ABC[b & 31]).join('');
const groupCode = (v) => (typeof v === 'string' && /^[A-Za-z2-9]{6}$/.test(v.trim()) ? v.trim().toUpperCase() : null);
async function myGroups(db, dev) {
  const { results } = await db.prepare(
    `SELECT g.code, g.name, g.owner, (SELECT COUNT(*) FROM members m2 WHERE m2.code = g.code) AS n
     FROM members m JOIN groups g ON g.code = m.code WHERE m.dev = ?1 ORDER BY m.joined`).bind(dev).all();
  return results.map((r) => ({ code: r.code, name: r.name, n: r.n, mine: r.owner === dev }));
}
async function groupBoard(db, code, day, dev) {
  const g = await db.prepare('SELECT code, name FROM groups WHERE code = ?1').bind(code).first();
  if (!g) throw new HttpError(404, 'no_group');
  if (!await db.prepare('SELECT 1 FROM members WHERE code = ?1 AND dev = ?2').bind(code, dev).first()) throw new HttpError(403, 'not_member');
  const { results } = await db.prepare(
    `SELECT p.dev, p.name, p.score FROM plays p JOIN members m ON m.dev = p.dev AND m.code = ?1
     WHERE p.day = ?2 AND p.done = 1 AND p.hidden = 0 AND p.dev NOT IN (SELECT dev FROM banned)
     ORDER BY p.score DESC, p.finished ASC LIMIT ?3`).bind(code, day, GROUP.board).all();
  const n = await db.prepare('SELECT COUNT(*) AS n FROM members WHERE code = ?1').bind(code).first();
  let rank = 0, prev = null;
  const rows = results.map((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } return { rank, name: SAFE.display(r.name), score: r.score, me: r.dev === dev }; });
  return { day, num: dayNum(day), code, name: g.name, members: n.n, rows, count: rows.length };
}

/* ---------- practice: replay a past day, unscored ---------- */
const dayArg = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
async function practiceOrder(db, d, today) {
  if (!d || d < LAUNCH_DAY || d >= today) throw new HttpError(404, 'no_day');
  const row = await db.prepare('SELECT ids FROM days WHERE day = ?1').bind(d).first();
  if (!row) throw new HttpError(404, 'no_day');
  const order = JSON.parse(row.ids).map((id) => PID.get(id)).filter((i) => i !== undefined);
  if (order.length !== 7) throw new HttpError(404, 'no_day');
  return order;
}

/* ---------- share and invite pages: link previews for group chats ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
};
function previewPage(origin, { title, desc, url, go }) {
  const img = `${origin}/assets/og.png`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="HOOSKRILLION">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta http-equiv="refresh" content="0;url=${esc(go)}">
</head><body style="background:#050a14;color:#eef2ff;font-family:monospace;text-align:center;padding:40px">
<p>${esc(title)}</p><p><a href="${esc(go)}" style="color:#4de3ff">Play HOOSKRILLION</a></p></body></html>`;
}
const PTS = [0, 10, 30, 60, 85, 100], SQ = ['⬛', '⬜', '🟦', '🟥', '🟪', '🟨'];
/* /s/14-5432110 : day number, then the tier of each of the seven answers (0 = miss, 5 = gem) */
export async function pages(request, env, opts = {}) {
  const url = new URL(request.url), now = opts.now ? opts.now() : Date.now();
  const html = (body, cache) => new Response(body, { headers: { ...PAGE_HEADERS, 'Cache-Control': cache } });
  const home = () => Response.redirect(`${url.origin}/`, 302);
  let m = url.pathname.match(/^\/s\/(\d{1,4})-([0-5]{7})\/?$/);
  if (m) {
    const num = Number(m[1]), tiers = [...m[2]].map(Number);
    if (num < 1 || num > dayNum(dayKey(now))) return home();
    const score = tiers.reduce((a, t) => a + PTS[t], 0), ft = (Math.min(1, score / 700) * 77).toFixed(1);
    return html(previewPage(url.origin, { title: `HOOSKRILLION #${num} · ${score} pts`, url: url.href, go: '/',
      desc: `${tiers.map((t) => SQ[t]).join('')} ${ft} of 77 ft up the Rotunda. Seven UVA prompts, 25 seconds each. Can you climb higher?` }), 'public, max-age=86400');
  }
  m = url.pathname.match(/^\/g\/([A-Za-z2-9]{6})\/?$/);
  if (m && env.DB) {
    const db = resilient(env.DB);
    try {
      await ensureSchema(db);
      const code = m[1].toUpperCase();
      const g = await db.prepare('SELECT name FROM groups WHERE code = ?1').bind(code).first();
      if (!g) return home();
      const n = await db.prepare('SELECT COUNT(*) AS n FROM members WHERE code = ?1').bind(code).first();
      return html(previewPage(url.origin, { title: `Join “${g.name}” on HOOSKRILLION`, url: url.href, go: `/?g=${code}`,
        desc: `${n.n} member${n.n === 1 ? '' : 's'} so far. A private leaderboard for the daily UVA trivia climb: seven prompts, 25 seconds each, rarer answers climb higher.` }), 'public, max-age=300');
    } catch (e) { console.error('page error', e && e.stack || e); return home(); }
  }
  return home();
}

/* ---------- request handling ---------- */
async function readBody(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) throw new HttpError(413, 'too_big');
  const text = await request.text();
  if (text.length > MAX_BODY) throw new HttpError(413, 'too_big');
  let b; try { b = JSON.parse(text || '{}'); } catch { throw new HttpError(400, 'bad_json'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new HttpError(400, 'bad_json');
  return b;
}
const intArg = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

export async function handle(request, env, opts = {}) {
  const now = opts.now ? opts.now() : Date.now();
  const lim = { ...LIMITS, ...(opts.limits || {}) };   // tests can lower these
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const method = request.method;
  const db = env.DB && resilient(env.DB);
  let setCookie = null;
  try {
    if (method !== 'GET' && method !== 'POST') throw new HttpError(405, 'method');
    if (method === 'POST') {
      // only this site's own pages may make moves (blocks cross-site form posts and CSRF)
      if (request.headers.get('Origin') !== url.origin) throw new HttpError(403, 'origin');
      if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) throw new HttpError(415, 'type');
    }
    if (!db) throw new HttpError(503, 'no_db');
    await ensureSchema(db);
    await ensureBank(db, now);

    // device id: a random 256-bit token in an HttpOnly cookie; the database only ever sees its hash
    const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-hk=([A-Za-z0-9_-]{43})(?:;|$)/);
    let token = m ? m[1] : null;
    if (!token) { token = randomToken(); setCookie = `${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=34560000`; }
    const dev = b64url(await sha256('dev:' + token));
    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    const day = dayKey(now);
    const out = (data, status = 200) => json(data, status, setCookie ? { 'Set-Cookie': setCookie } : {});

    if (method === 'GET' && route === 'state') {
      const row = await settle(db, await getPlay(db, day, dev), now);
      return out(await view(db, row, day, now, dev));
    }
    if (method === 'GET' && route === 'board') return out(await board(db, day, dev));
    if (method === 'GET' && route === 'recap') return out(await recap(db, day, now));
    if (method === 'GET' && route === 'groups') return out({ groups: await myGroups(db, dev) });
    if (method === 'GET' && route === 'group') {
      const code = groupCode(url.searchParams.get('code'));
      if (!code) throw new HttpError(400, 'bad_code');
      if (url.searchParams.get('peek')) {
        // what a join link shows before joining: the group's name and size, nothing about its members
        const g = await db.prepare('SELECT name FROM groups WHERE code = ?1').bind(code).first();
        if (!g) throw new HttpError(404, 'no_group');
        const n = await db.prepare('SELECT COUNT(*) AS n FROM members WHERE code = ?1').bind(code).first();
        const mine = await db.prepare('SELECT 1 FROM members WHERE code = ?1 AND dev = ?2').bind(code, dev).first();
        return out({ code, name: g.name, members: n.n, member: !!mine });
      }
      return out(await groupBoard(db, code, day, dev));
    }
    if (method === 'GET' && route === 'practice') {
      const d = url.searchParams.get('day');
      if (!d) {
        const { results } = await db.prepare('SELECT day FROM days WHERE day < ?1 AND day >= ?2 ORDER BY day DESC LIMIT 90').bind(day, LAUNCH_DAY).all();
        return out({ days: results.map((r) => ({ day: r.day, num: dayNum(r.day) })) });
      }
      const order = await practiceOrder(db, dayArg(d), day);
      return out({ day: d, num: dayNum(d), prompts: order.map((pi) => P[pi].q), key: answerKey(order) });
    }

    if (method === 'POST' && route === 'challenge') {
      if (!await allow(db, 'ch:' + ip, lim.challenge, 36e5, now)) throw new HttpError(429, 'slow');
      const id = randomToken(), salt = randomToken();
      if (Math.random() < 0.05) await db.batch([
        db.prepare('DELETE FROM challenges WHERE exp < ?1').bind(now),
        db.prepare('DELETE FROM limits WHERE exp < ?1').bind(now),
        db.prepare('DELETE FROM transfers WHERE exp < ?1').bind(now)]);
      await db.prepare('INSERT INTO challenges (id, salt, exp) VALUES (?1, ?2, ?3)').bind(id, salt, now + 120000).run();
      return out({ id, salt, bits: POW_BITS });
    }

    const b = method === 'POST' ? await readBody(request) : {};

    if (method === 'POST' && route === 'start') {
      let row = await getPlay(db, day, dev);
      if (row) return out(await view(db, await settle(db, row, now), day, now, dev)); // already climbing today
      const chk = SAFE.check(typeof b.name === 'string' ? b.name.slice(0, 64) : '');
      if (!chk.ok) throw new HttpError(400, 'name', { why: chk.why });
      if (await db.prepare('SELECT 1 FROM banned WHERE dev = ?1').bind(dev).first()) throw new HttpError(403, 'blocked');
      if (!await allow(db, 'st:' + ip, lim.start, 36e5, now)) throw new HttpError(429, 'slow');
      // proof of work: single use, expires in two minutes
      if (typeof b.ch !== 'string' || typeof b.nonce !== 'string' || b.ch.length > 64 || b.nonce.length > 32) throw new HttpError(400, 'pow');
      const ch = await db.prepare('DELETE FROM challenges WHERE id = ?1 AND exp >= ?2 RETURNING salt').bind(b.ch, now).first();
      if (!ch || leadingZeroBits(await sha256(ch.salt + ':' + b.nonce)) < POW_BITS) throw new HttpError(400, 'pow');
      const net = b64url(await sha256('net:' + day + ':' + ip)).slice(0, 12);
      await db.prepare('INSERT OR IGNORE INTO plays (day, dev, name, net, started) VALUES (?1, ?2, ?3, ?4, ?5)')
        .bind(day, dev, chk.name, net, now).run();
      row = await getPlay(db, day, dev);
      return out(await view(db, row, day, now, dev));
    }

    if (method === 'POST' && (route === 'next' || route === 'answer')) {
      const i = intArg(b.i, 0, 6);
      if (i === null) throw new HttpError(400, 'bad_index');
      let row = await getPlay(db, day, dev);
      if (!row) throw new HttpError(409, 'no_climb');
      row = await settle(db, row, now);
      const stale = row.done || row.idx !== i;

      if (route === 'next') {
        // start prompt i's clock; the prompt text is revealed only now
        if (!stale && !row.deadline) {
          await db.prepare('UPDATE plays SET deadline = ?1 WHERE day = ?2 AND dev = ?3 AND idx = ?4 AND deadline = 0 AND done = 0')
            .bind(now + CLOCK, day, dev, i).run();
          row = await getPlay(db, day, dev);
        }
        return out(await view(db, row, day, now, dev));
      }

      // answer
      if (stale || !row.deadline) return out({ ok: false, why: 'stale', view: await view(db, row, day, now, dev) });
      const final = b.final === true;
      const raw = SAFE.clean(typeof b.guess === 'string' ? b.guess.slice(0, 200) : '').slice(0, 60);
      if (!final && now < row.last_try + COOL) return out({ ok: false, why: 'cool' });
      const p = P[(await orderFor(db, day))[i]];
      const hit = raw ? match(p, raw) : null;
      if (hit && hit.e) {
        if (!await lock(db, row, i, { c: hit.e.name, t: hit.e.tier, h: hit.how, r: raw }, now)) {
          return out({ ok: false, why: 'stale', view: await view(db, await getPlay(db, day, dev), day, now, dev) });
        }
        return out({ ok: true, view: await view(db, await getPlay(db, day, dev), day, now, dev) });
      }
      if (final) {
        // time's up: whatever was typed didn't count, so it's a miss (only once the clock has really run down)
        if (now < row.deadline - 1000) throw new HttpError(400, 'early');
        await lock(db, row, i, { c: '', t: 0, h: 'miss', r: raw }, now);
        return out({ ok: true, view: await view(db, await getPlay(db, day, dev), day, now, dev) });
      }
      if (!raw) return out({ ok: false, why: 'empty' });
      await db.prepare('UPDATE plays SET last_try = ?1 WHERE day = ?2 AND dev = ?3 AND idx = ?4').bind(now, day, dev, i).run();
      return out({ ok: false, why: hit && hit.amb ? 'amb' : 'no', raw });
    }

    if (method === 'POST' && route === 'practice') {
      // a past day's prompt, checked like the real thing but never saved: no score, no leaderboard
      if (!await allow(db, 'pr:' + ip, lim.practice, 36e5, now)) throw new HttpError(429, 'slow');
      const i = intArg(b.i, 0, 6);
      if (i === null) throw new HttpError(400, 'bad_index');
      const order = await practiceOrder(db, dayArg(b.day), day);
      const raw = SAFE.clean(typeof b.guess === 'string' ? b.guess.slice(0, 200) : '').slice(0, 60);
      if (!raw) return out({ ok: false, why: 'empty' });
      const hit = match(P[order[i]], raw);
      if (hit && hit.e) return out({ ok: true, pick: { canon: hit.e.name, tier: hit.e.tier, how: hit.how, raw } });
      return out({ ok: false, why: hit && hit.amb ? 'amb' : 'no', raw });
    }

    if (method === 'POST' && route.startsWith('group/')) {
      if (await db.prepare('SELECT 1 FROM banned WHERE dev = ?1').bind(dev).first()) throw new HttpError(403, 'blocked');
      const joined = (await db.prepare('SELECT COUNT(*) AS n FROM members WHERE dev = ?1').bind(dev).first()).n;
      if (route === 'group/create') {
        const chk = SAFE.check(typeof b.name === 'string' ? b.name.slice(0, 64) : '');
        if (!chk.ok) throw new HttpError(400, 'name', { why: chk.why });
        if (!chk.name) throw new HttpError(400, 'name', { why: 'Give your group a name.' });
        if (joined >= GROUP.maxJoined) throw new HttpError(409, 'too_many_groups');
        const owned = (await db.prepare('SELECT COUNT(*) AS n FROM groups WHERE owner = ?1').bind(dev).first()).n;
        if (owned >= GROUP.maxOwned) throw new HttpError(409, 'too_many_groups');
        if (!await allow(db, 'gc:' + ip, lim.group, 36e5, now)) throw new HttpError(429, 'slow');
        let code = null;
        for (let k = 0; k < 5 && !code; k++) {
          const c = newCode(6);
          const r = await db.prepare('INSERT OR IGNORE INTO groups (code, name, owner, created) VALUES (?1, ?2, ?3, ?4)').bind(c, chk.name, dev, now).run();
          if (r.meta.changes === 1) code = c;
        }
        if (!code) throw new HttpError(503, 'busy');
        await db.prepare('INSERT OR IGNORE INTO members (code, dev, joined) VALUES (?1, ?2, ?3)').bind(code, dev, now).run();
        return out({ ok: true, code, name: chk.name, groups: await myGroups(db, dev) });
      }
      const code = groupCode(b.code);
      if (!code) throw new HttpError(400, 'bad_code');
      if (route === 'group/join') {
        const g = await db.prepare('SELECT name FROM groups WHERE code = ?1').bind(code).first();
        if (!g) throw new HttpError(404, 'no_group');
        if (!await db.prepare('SELECT 1 FROM members WHERE code = ?1 AND dev = ?2').bind(code, dev).first()) {
          if (joined >= GROUP.maxJoined) throw new HttpError(409, 'too_many_groups');
          const n = (await db.prepare('SELECT COUNT(*) AS n FROM members WHERE code = ?1').bind(code).first()).n;
          if (n >= GROUP.maxMembers) throw new HttpError(409, 'full');
          if (!await allow(db, 'gj:' + ip, lim.join, 36e5, now)) throw new HttpError(429, 'slow');
          await db.prepare('INSERT OR IGNORE INTO members (code, dev, joined) VALUES (?1, ?2, ?3)').bind(code, dev, now).run();
        }
        return out({ ok: true, code, name: g.name, groups: await myGroups(db, dev) });
      }
      if (route === 'group/leave') {
        await db.prepare('DELETE FROM members WHERE code = ?1 AND dev = ?2').bind(code, dev).run();
        return out({ ok: true, groups: await myGroups(db, dev) });
      }
      throw new HttpError(404, 'not_found');
    }

    if (method === 'POST' && route === 'transfer') {
      // a one-time code that moves this browser's climbs and streak to another browser or a home-screen app
      if (setCookie) throw new HttpError(409, 'nothing_yet');
      if (!await allow(db, 'tr:' + ip, lim.transfer, 36e5, now)) throw new HttpError(429, 'slow');
      await db.prepare('DELETE FROM transfers WHERE exp < ?1').bind(now).run();
      const code = newCode(8);
      await db.prepare('INSERT INTO transfers (code, token, exp) VALUES (?1, ?2, ?3)').bind(code, token, now + 15 * 60000).run();
      return out({ code: code.slice(0, 4) + '-' + code.slice(4), minutes: 15 });
    }
    if (method === 'POST' && route === 'transfer/claim') {
      if (!await allow(db, 'tc:' + ip, lim.transfer, 36e5, now)) throw new HttpError(429, 'slow');
      const code = typeof b.code === 'string' ? b.code.toUpperCase().replace(/[^A-Z2-9]/g, '') : '';
      if (code.length !== 8) throw new HttpError(400, 'bad_code');
      const t = await db.prepare('DELETE FROM transfers WHERE code = ?1 AND exp >= ?2 RETURNING token').bind(code, now).first();
      if (!t || !/^[A-Za-z0-9_-]{43}$/.test(t.token)) throw new HttpError(404, 'no_code');
      const moved = `${COOKIE}=${t.token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=34560000`;
      return json({ ok: true }, 200, { 'Set-Cookie': moved });
    }

    if (method === 'POST' && route === 'suggest') {
      // "missing an answer?" reports, only after finishing today's climb; the owner reviews them in D1
      const i = intArg(b.i, 0, 6);
      if (i === null) throw new HttpError(400, 'bad_index');
      const row = await getPlay(db, day, dev);
      if (!row || !row.done) throw new HttpError(409, 'not_done');
      const text = SAFE.clean(typeof b.text === 'string' ? b.text.slice(0, 200) : '').slice(0, 60);
      if (text.length < 2) throw new HttpError(400, 'too_short');
      const p = P[(await orderFor(db, day))[i]];
      const hit = match(p, text);
      if (hit && hit.e) return out({ ok: false, why: 'listed', canon: hit.e.name });
      const mine = await db.prepare('SELECT COUNT(*) AS n FROM suggestions WHERE dev = ?1 AND day = ?2').bind(dev, day).first();
      if (mine.n >= 10) throw new HttpError(429, 'slow');
      await db.prepare('INSERT INTO suggestions (day, prompt, text, dev, t) VALUES (?1, ?2, ?3, ?4, ?5)').bind(day, p.id, text, dev, now).run();
      return out({ ok: true });
    }

    throw new HttpError(404, 'not_found');
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code, ...(e.extra || {}) }, e.status, setCookie ? { 'Set-Cookie': setCookie } : {});
    console.error('api error', e && e.stack || e);
    return json({ error: 'server' }, 500);
  }
}
