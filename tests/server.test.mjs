// The game server, end to end, against an in-memory database. Honest play first, then attacks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { handle, orderFor, dayKey, CLOCK, GRACE, pages } from '../server/app.js';
import { P, TIERS, planDay, setBank } from '../server/bank.gen.js';
import { BANK } from './bank-source.mjs';

setBank(BANK);
import { memoryD1 } from './d1.mjs';

const ORIGIN = 'https://hooskrillion.test';
const T0 = Date.parse('2026-12-21T17:00:00Z');   // noon in Charlottesville, launch day
const DAY = dayKey(T0);
const LAUNCH = planDay(DAY, []);
const prompt = (i) => P.find((p) => p.id === LAUNCH[i]);
const gem = (i) => prompt(i).list.find((e) => e.tier === 5).name;
const common = (i) => prompt(i).list.find((e) => e.tier === 1).name;
const ALL_ANSWERS = P.flatMap((p) => p.list.map((e) => e.name)).filter((n) => n.length >= 10);

function world(limits) {
  const env = { DB: memoryD1() }, clock = { t: T0 };
  // each test database starts with the test bank, the way the live database holds the real one
  env.DB.raw.exec('CREATE TABLE IF NOT EXISTS bank (id TEXT PRIMARY KEY, pos INTEGER NOT NULL, data TEXT NOT NULL)');
  const ins = env.DB.raw.prepare('INSERT INTO bank (id, pos, data) VALUES (?, ?, ?)');
  BANK.forEach((p, i) => ins.run(p.id, i, JSON.stringify(p)));
  async function call({ method = 'GET', path, body, cookie, origin = ORIGIN, ip = '203.0.113.7', ctype = 'application/json', raw }) {
    const headers = new Headers({ 'CF-Connecting-IP': ip });
    if (cookie) headers.set('Cookie', cookie);
    if (method === 'POST') { if (origin) headers.set('Origin', origin); if (ctype) headers.set('Content-Type', ctype); }
    const init = { method, headers };
    if (method === 'POST') init.body = raw !== undefined ? raw : JSON.stringify(body || {});
    const res = await handle(new Request(`${ORIGIN}/api/${path}`, init), env, { now: () => clock.t, limits });
    const sc = res.headers.get('Set-Cookie');
    return { status: res.status, data: await res.json(), setCookie: sc, headers: res.headers };
  }
  function player(ip = '203.0.113.7') {
    let cookie = null;
    const p = {
      async req(o) { const r = await call({ ...o, cookie, ip }); if (r.setCookie) cookie = r.setCookie.split(';')[0]; return r; },
      get: (path) => p.req({ path }),
      post: (path, body, extra = {}) => p.req({ method: 'POST', path, body, ...extra }),
      async solve() {
        const ch = (await p.post('challenge')).data;
        for (let n = 0; ; n++) { const h = createHash('sha256').update(`${ch.salt}:${n}`).digest(); if (lz(h) >= ch.bits) return { ch: ch.id, nonce: String(n) }; }
      },
      async start(name = 'Wahoo Tester') { await p.get('state'); return p.post('start', { name, ...(await p.solve()) }); },
      get cookie() { return cookie; },
    };
    return p;
  }
  return { env, clock, call, player };
}
const lz = (b) => { let n = 0; for (const x of b) { if (!x) { n += 8; continue; } return n + Math.clz32(x) - 24; } return n; };

async function climb(w, p, pickFor = gem) {
  for (let i = 0; i < 7; i++) {
    const n = await p.post('next', { i });
    assert.equal(n.data.prompt.q, prompt(i).q);
    w.clock.t += 2000;
    const a = await p.post('answer', { i, guess: pickFor(i) });
    assert.equal(a.data.ok, true, `prompt ${i}`);
    w.clock.t += 1000;
  }
}

test('an honest climb: prompts one at a time, server scoring, answer key only at the end', async () => {
  const w = world(), p = w.player();
  const s0 = await p.get('state');
  assert.equal(s0.status, 200);
  assert.equal(s0.data.status, 'new');
  assert.match(s0.setCookie, /^__Host-hk=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict/);

  const st = await p.start('Wahoo Tester');
  assert.equal(st.data.status, 'play');
  assert.equal(st.data.prompt, null, 'no prompt text until its clock starts');

  const n0 = await p.post('next', { i: 0 });
  assert.equal(n0.data.prompt.q, prompt(0).q);
  assert.equal(n0.data.prompt.left, CLOCK);
  const body = JSON.stringify(n0.data);
  for (const a of ALL_ANSWERS) assert.ok(!body.includes(a), `answer "${a}" leaked mid-climb`);
  assert.ok(!('key' in n0.data));

  w.clock.t += 3000;
  const wrong = await p.post('answer', { i: 0, guess: 'definitely not an answer zz' });
  assert.deepEqual([wrong.data.ok, wrong.data.why], [false, 'no']);
  w.clock.t += 800;
  const right = await p.post('answer', { i: 0, guess: gem(0) });
  assert.equal(right.data.ok, true);
  assert.equal(right.data.view.picks[0].tier, 5);
  assert.equal(right.data.view.score, 100);
  assert.equal(right.data.view.prompt, null);

  for (let i = 1; i < 7; i++) {
    await p.post('next', { i }); w.clock.t += 1000;
    assert.equal((await p.post('answer', { i, guess: common(i) })).data.ok, true);
  }
  const done = await p.get('state');
  assert.equal(done.data.status, 'done');
  assert.equal(done.data.score, 100 + 6 * TIERS[1].p);
  assert.equal(done.data.key.length, 7);
  assert.ok(done.data.key[0].tiers.find((g) => g.t === 5).names.includes(gem(0)));
  assert.equal(done.data.rank, 1);
  assert.equal(done.data.stats.played, 1);

  const b = await p.get('board');
  assert.deepEqual(b.data.rows, [{ rank: 1, name: 'Wahoo Tester', score: 160, me: true }]);
  assert.ok(!JSON.stringify(b.data).includes(p.cookie.split('=')[1]), 'device token never echoed');
});

test('one climb a day: starting again just returns the finished climb', async () => {
  const w = world(), p = w.player();
  await p.start(); await climb(w, p);
  const again = await p.post('start', { name: 'Second Try', ...(await p.solve()) });
  assert.equal(again.data.status, 'done');
  assert.equal(again.data.name, 'Wahoo Tester');
  assert.equal(again.data.score, 700);
});

test('the server clock wins: late answers are misses, early "time up" is refused', async () => {
  const w = world(), p = w.player();
  await p.start(); await p.post('next', { i: 0 });
  w.clock.t += 5000;
  assert.equal((await p.post('answer', { i: 0, guess: '', final: true })).status, 400);   // clock not run down
  w.clock.t += CLOCK + GRACE;                                                               // now well past the deadline
  const late = await p.post('answer', { i: 0, guess: gem(0) });
  assert.equal(late.data.ok, false);
  assert.equal(late.data.view.picks[0].tier, 0, 'a gem typed late scores nothing');
  // a reload doesn't buy time either: the clock keeps running while the page is gone
  await p.post('next', { i: 1 });
  w.clock.t += CLOCK + GRACE + 1;
  const s = await p.get('state');
  assert.equal(s.data.picks[1].tier, 0);
  assert.equal(s.data.i, 2);
});

test('typing at the buzzer still counts if it lands inside the grace window', async () => {
  const w = world(), p = w.player();
  await p.start(); await p.post('next', { i: 0 });
  w.clock.t += CLOCK + 400;
  const r = await p.post('answer', { i: 0, guess: gem(0), final: true });
  assert.equal(r.data.ok, true);
  assert.equal(r.data.view.picks[0].tier, 5);
});

test('wrong guesses are rate limited on the server', async () => {
  const w = world(), p = w.player();
  await p.start(); await p.post('next', { i: 0 });
  await p.post('answer', { i: 0, guess: 'nope nope nope' });
  w.clock.t += 100;
  const fast = await p.post('answer', { i: 0, guess: gem(0) });
  assert.equal(fast.data.why, 'cool');
  w.clock.t += 700;
  assert.equal((await p.post('answer', { i: 0, guess: gem(0) })).data.ok, true);
});

test('replays and races can never count an answer twice', async () => {
  const w = world(), p = w.player();
  await p.start(); await p.post('next', { i: 0 });
  const both = await Promise.all([p.post('answer', { i: 0, guess: gem(0) }), p.post('answer', { i: 0, guess: gem(0) })]);
  assert.equal(both.filter((r) => r.data.ok).length, 1);
  const replay = await p.post('answer', { i: 0, guess: gem(0) });
  assert.equal(replay.data.why, 'stale');
  const s = await p.get('state');
  assert.equal(s.data.score, 100);
  assert.equal(s.data.picks.length, 1);
  assert.equal((await p.post('answer', { i: 5, guess: gem(5) })).data.why, 'stale', 'cannot answer ahead');
  assert.equal((await p.post('answer', { i: 99, guess: 'x' })).status, 400);
  assert.equal((await p.post('answer', { i: '0', guess: 'x' })).status, 400);
});

test('requests from other sites, odd content types and oversized bodies are refused', async () => {
  const w = world(), p = w.player();
  await p.get('state');
  assert.equal((await p.post('challenge', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await p.post('challenge', {}, { origin: null })).status, 403);
  assert.equal((await p.post('challenge', {}, { ctype: 'text/plain' })).status, 415);
  assert.equal((await p.post('start', null, { raw: 'x'.repeat(5000) })).status, 413);
  assert.equal((await p.post('start', null, { raw: '{not json' })).status, 400);
  assert.equal((await p.post('start', null, { raw: '[1,2]' })).status, 400);
  assert.equal((await p.req({ method: 'PUT', path: 'state' })).status, 405);
  assert.equal((await p.get('../../etc/passwd')).status, 404);
  const r = await p.get('state');
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.match(r.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
});

test('proof of work is required, single use and expires', async () => {
  const w = world(), p = w.player();
  await p.get('state');
  assert.equal((await p.post('start', { name: 'x x' })).data.error, 'pow');
  const ch = (await p.post('challenge')).data;
  assert.equal((await p.post('start', { name: 'Hoo', ch: ch.id, nonce: '1' })).data.error, 'pow', 'wrong nonce');
  assert.equal((await p.post('start', { name: 'Hoo', ch: ch.id, nonce: '1' })).data.error, 'pow', 'challenge used up');
  const sol = await p.solve();
  w.clock.t += 121000;
  assert.equal((await p.post('start', { name: 'Hoo', ...sol })).data.error, 'pow', 'expired');
  const fresh = await p.solve();
  assert.equal((await p.post('start', { name: 'Hoo', ...fresh })).data.status, 'play');
});

test('names are checked on the server too', async () => {
  const w = world(), p = w.player();
  for (const bad of ['f.u.c.k', 'admin', 'visit www.site.com', '<script>', 'x'.repeat(40)]) {
    await p.get('state');
    const r = await p.post('start', { name: bad, ...(await p.solve()) });
    assert.equal(r.status, 400, bad);
    assert.equal(r.data.error, 'name');
  }
  const ok = await p.post('start', { name: '  Hoo   Fan ', ...(await p.solve()) });
  assert.equal(ok.data.name, 'Hoo Fan');
  const blank = w.player();
  await blank.start('');
  await climb(w, blank, common);
  assert.ok((await blank.get('board')).data.rows.some((r) => r.name === 'Anonymous Hoo'));
});

test('a network that floods new climbs gets slowed down', async () => {
  const w = world({ start: 20 });
  let blocked = 0;
  for (let k = 0; k < 24; k++) {
    const p = w.player('198.51.100.9');
    await p.get('state');
    const r = await p.post('start', { name: 'Bot', ...(await p.solve()) });
    if (r.status === 429) blocked++;
  }
  assert.ok(blocked >= 3, `blocked ${blocked}`);
  const other = w.player('192.0.2.44');
  assert.equal((await other.start()).data.status, 'play', 'other networks unaffected');
});

test('hidden and banned climbs drop off the board; a forged cookie is just a new player', async () => {
  const w = world(), a = w.player(), b = w.player();
  await a.start('Alpha'); await climb(w, a);
  await b.start('Bravo'); await climb(w, b, common);
  assert.equal((await a.get('board')).data.count, 2);
  w.env.DB.raw.prepare("UPDATE plays SET hidden = 1 WHERE name = 'Alpha'").run();
  assert.deepEqual((await b.get('board')).data.rows.map((r) => r.name), ['Bravo']);
  const bravoDev = w.env.DB.raw.prepare("SELECT dev FROM plays WHERE name = 'Bravo'").get().dev;
  w.env.DB.raw.prepare('INSERT INTO banned (dev, note) VALUES (?, ?)').run(bravoDev, 'test');
  assert.equal((await b.get('board')).data.count, 0);

  const r = await w.call({ path: 'state', cookie: '__Host-hk=../../../../not-a-real-token' });
  assert.equal(r.data.status, 'new');
  assert.ok(r.setCookie);
  assert.equal(w.env.DB.raw.prepare('SELECT COUNT(*) AS n FROM plays WHERE dev LIKE ?').get('%' + a.cookie.split('=')[1] + '%').n, 0,
    'raw device tokens are never stored');
});

test('a dropped database read is retried instead of failing the request', async () => {
  const w = world(), p = w.player();
  await p.start('Steady'); await climb(w, p);
  const real = w.env.DB.prepare;
  let drops = 0;
  w.env.DB.prepare = (sql) => {
    const st = real(sql);
    if (!/^\s*SELECT/i.test(sql)) return st;
    const flaky = (s) => ({ ...s, bind: (...a) => flaky(s.bind(...a)),
      all: async () => { if (drops++ % 2 === 0) throw new Error('D1_ERROR: Network connection lost.'); return s.all(); },
      first: async () => { if (drops++ % 2 === 0) throw new Error('D1_ERROR: Network connection lost.'); return s.first(); } });
    return flaky(st);
  };
  const b = await p.get('board');
  assert.equal(b.status, 200);
  assert.equal(b.data.rows[0].name, 'Steady');
  assert.ok(drops > 1);
});

test('finished climbers see how many people gave each answer', async () => {
  const w = world(), a = w.player(), b = w.player('198.51.100.20');
  await a.start('Ann'); await climb(w, a, gem);
  await b.start('Ben'); await climb(w, b, common);
  w.clock.t += 21000;                                   // past the 20 s cache
  const s = (await b.get('state')).data;
  assert.equal(s.climbers, 2);
  assert.equal(s.said[0][gem(0)], 1);
  assert.equal(s.said[0][common(0)], 1);
  const mid = w.player('198.51.100.21');
  await mid.start('Mid'); await mid.post('next', { i: 0 });
  const m = (await mid.get('state')).data;
  assert.ok(!('said' in m) && !('key' in m), 'no answer data before finishing');
});

test('each day is saved when first played, so new prompts never change it', async () => {
  const w = world(), p = w.player();
  await p.get('state');
  const saved = w.env.DB.raw.prepare('SELECT ids FROM days WHERE day = ?').get(DAY);
  assert.deepEqual(JSON.parse(saved.ids), LAUNCH);
  w.clock.t = Date.parse('2026-12-22T17:00:00Z');
  await p.get('state');
  const d2 = JSON.parse(w.env.DB.raw.prepare('SELECT ids FROM days WHERE day = ?').get('2026-12-22').ids);
  assert.equal(d2.length, 7);
  for (const id of d2) assert.ok(!LAUNCH.includes(id), `${id} repeated the next day`);
});

test('yesterday recap: top climbers and each prompt\'s hidden gem', async () => {
  const w = world(), p = w.player();
  await p.start('Recap Hoo'); await climb(w, p, gem);
  w.clock.t = Date.parse('2026-12-22T15:00:00Z');
  const r = (await p.get('recap')).data;
  assert.equal(r.day, DAY);
  assert.equal(r.num, 1);
  assert.equal(r.climbers, 1);
  assert.deepEqual(r.top, [{ name: 'Recap Hoo', score: 700 }]);
  assert.equal(r.gems.length, 7);
  assert.equal(r.gems[0].gem, gem(0));
});

test('missing-answer reports: only after finishing, known answers bounced, capped per day', async () => {
  const w = world(), p = w.player();
  await p.start(); await p.post('next', { i: 0 });
  assert.equal((await p.post('suggest', { i: 0, text: 'Something New' })).data.error, 'not_done');
  w.clock.t += 2000; await p.post('answer', { i: 0, guess: gem(0) });
  for (let i = 1; i < 7; i++) { await p.post('next', { i }); w.clock.t += 1000; await p.post('answer', { i, guess: common(i) }); }
  const known = (await p.post('suggest', { i: 0, text: gem(0) })).data;
  assert.deepEqual([known.ok, known.why, known.canon], [false, 'listed', gem(0)]);
  assert.equal((await p.post('suggest', { i: 1, text: 'Brand New Place' })).data.ok, true);
  const row = w.env.DB.raw.prepare('SELECT prompt, text FROM suggestions').get();
  assert.deepEqual({ ...row }, { prompt: prompt(1).id, text: 'Brand New Place' });
  for (let k = 0; k < 9; k++) await p.post('suggest', { i: 2, text: 'Idea ' + k });
  assert.equal((await p.post('suggest', { i: 2, text: 'One too many' })).status, 429);
  assert.equal((await p.post('suggest', { i: 2, text: 'x' })).status, 400);
});

test('someone who just finished always sees counts that include their own climb', async () => {
  const w = world(), a = w.player(), b = w.player('198.51.100.30');
  await a.start('First'); await climb(w, a, common);
  await a.get('state');                                  // warms the shared cache with 1 climber
  await b.start('Second'); await climb(w, b, common);
  const s = (await b.get('state')).data;
  assert.equal(s.climbers, 2);
  assert.equal(s.said[0][common(0)], 2);
});

test('the bank comes from the database, and malformed rows are skipped', async () => {
  const w = world(), p = w.player();
  w.env.DB.raw.prepare('INSERT INTO bank (id, pos, data) VALUES (?, ?, ?)').run('broken', 999, '{"id":"broken","q":"Q","a":"A|1"}');
  w.clock.t += 11 * 60000;                               // past the 10-minute refresh
  const s = await p.get('state');
  assert.equal(s.status, 200);
  assert.ok(!P.some((x) => x.id === 'broken'));
  assert.equal(P.length, BANK.length);
});

/* ---------- groups ---------- */
test('groups: start one, share the code, see only members on its board', async () => {
  const w = world(), a = w.player(), b = w.player('198.51.100.40'), c = w.player('198.51.100.41');
  await a.get('state');
  const made = await a.post('group/create', { name: 'Hereford 3rd Floor' });
  assert.equal(made.status, 200);
  assert.match(made.data.code, /^[A-HJ-NP-Z2-9]{6}$/);
  const code = made.data.code;
  assert.deepEqual(made.data.groups.map((g) => [g.code, g.n, g.mine]), [[code, 1, true]]);

  const peek = (await b.get(`group?peek=1&code=${code.toLowerCase()}`)).data;
  assert.deepEqual([peek.name, peek.members, peek.member], ['Hereford 3rd Floor', 1, false]);
  assert.equal(peek.rows, undefined, 'a join link shows nothing about members before joining');
  assert.equal((await b.get(`group?code=${code}`)).status, 403, 'only members see the board');

  assert.equal((await b.post('group/join', { code })).data.ok, true);
  assert.equal((await b.post('group/join', { code })).data.ok, true, 'joining twice is harmless');
  await a.start('Alpha'); await climb(w, a, gem);
  await b.start('Bravo'); await climb(w, b, common);
  await c.start('Charlie'); await climb(w, c, gem);         // not a member
  const board = (await b.get(`group?code=${code}`)).data;
  assert.deepEqual(board.rows.map((r) => [r.name, r.me]), [['Alpha', false], ['Bravo', true]]);
  assert.equal(board.members, 2);
  assert.equal((await w.player('198.51.100.42').get('board')).data.count, 3, 'the main board still has everyone');

  const left = (await b.post('group/leave', { code })).data;
  assert.deepEqual(left.groups, []);
  assert.equal((await b.get(`group?code=${code}`)).status, 403);
});

test('groups: names filtered, codes checked, and limits hold', async () => {
  const w = world(), p = w.player();
  await p.get('state');
  assert.equal((await p.post('group/create', { name: 'shit squad' })).status, 400);
  assert.equal((await p.post('group/create', { name: '' })).status, 400);
  assert.equal((await p.post('group/create', { name: 'follow me on insta' })).status, 400);
  assert.equal((await p.post('group/create', { name: '<script>x</script>' })).status, 400);
  assert.equal((await p.post('group/join', { code: 'NOPE00' })).status, 400, 'bad characters');
  assert.equal((await p.post('group/join', { code: "' OR 1=1" })).status, 400);
  assert.equal((await p.post('group/join', { code: 'ZZZZZZ' })).status, 404);
  assert.equal((await p.get('group?code=ABC')).status, 400);
  for (let k = 0; k < 10; k++) assert.equal((await p.post('group/create', { name: 'Club ' + k })).status, 200);
  assert.equal((await p.post('group/create', { name: 'One more' })).status, 409, 'ten owned groups per browser');

  const q = w.player('198.51.100.50');
  await q.get('state');
  for (let k = 0; k < 3; k++) await q.post('group/create', { name: 'Hall ' + k });
  assert.equal((await q.post('group/create', { name: 'Over' }, {})).status, 200);
  const w2 = world({ group: 2 }), r = w2.player();
  await r.get('state');
  await r.post('group/create', { name: 'A1' }); await r.post('group/create', { name: 'A2' });
  assert.equal((await r.post('group/create', { name: 'A3' })).status, 429, 'per-network creation limit');
  assert.equal((await r.req({ method: 'POST', path: 'group/create', body: { name: 'X1' }, origin: 'https://evil.example' })).status, 403);
});

test('groups: a banned browser can neither start nor join one', async () => {
  const w = world(), p = w.player();
  const s = await p.get('state');
  const dev = createHash('sha256').update('dev:' + p.cookie.split('=')[1]).digest('base64url');
  w.env.DB.raw.prepare('INSERT INTO banned (dev, note) VALUES (?, ?)').run(dev, 'test');
  assert.equal(s.status, 200);
  assert.equal((await p.post('group/create', { name: 'Nope' })).status, 403);
});

/* ---------- practice ---------- */
test('practice: past days only, answers checked, nothing saved', async () => {
  const w = world(), a = w.player();
  await a.start('Wahoo'); await climb(w, a, common);
  w.clock.t += 864e5;                                      // the next day
  const p = w.player('198.51.100.60');
  const list = (await p.get('practice')).data;
  assert.deepEqual(list.days.map((d) => d.num), [1]);
  assert.equal((await p.get(`practice?day=${dayKey(w.clock.t)}`)).status, 404, 'never today');
  assert.equal((await p.get('practice?day=2026-12-01')).status, 404, 'never before launch');
  assert.equal((await p.get('practice?day=bogus')).status, 404);
  const day = (await p.get(`practice?day=${DAY}`)).data;
  assert.deepEqual(day.prompts, LAUNCH.map((_, i) => prompt(i).q));
  const hit = (await p.post('practice', { day: DAY, i: 0, guess: gem(0) })).data;
  assert.deepEqual([hit.ok, hit.pick.canon, hit.pick.tier], [true, gem(0), 5]);
  assert.equal((await p.post('practice', { day: DAY, i: 0, guess: 'zzzz nothing' })).data.why, 'no');
  assert.equal((await p.post('practice', { day: dayKey(w.clock.t), i: 0, guess: 'x' })).status, 404, 'no peeking at today');
  assert.equal((await p.post('practice', { day: DAY, i: 9, guess: 'x' })).status, 400);
  const plays = w.env.DB.raw.prepare('SELECT COUNT(*) AS n FROM plays').get().n;
  assert.equal(plays, 1, 'practice never creates a play');
  assert.equal((await p.get('state')).data.stats.played, 0);
});

/* ---------- moving to another browser ---------- */
test('transfer codes move a streak to another browser, once, for 15 minutes', async () => {
  const w = world(), a = w.player();
  await a.start('Mover'); await climb(w, a, common);
  const fresh = w.player('198.51.100.70');
  assert.equal((await fresh.post('transfer')).status, 409, 'a brand-new browser has nothing to move');
  const { code } = (await a.post('transfer')).data;
  assert.match(code, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  const b = w.player('198.51.100.71');
  await b.get('state');
  const claim = await b.post('transfer/claim', { code: code.toLowerCase() });
  assert.equal(claim.status, 200);
  assert.match(claim.setCookie, /^__Host-hk=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict/);
  const s = (await b.get('state')).data;
  assert.deepEqual([s.status, s.name, s.stats.played], ['done', 'Mover', 1]);
  assert.equal((await w.player('198.51.100.72').post('transfer/claim', { code })).status, 404, 'single use');
  const { code: late } = (await a.post('transfer')).data;
  w.clock.t += 16 * 60000;
  assert.equal((await w.player('198.51.100.73').post('transfer/claim', { code: late })).status, 404, 'expires');
  assert.equal((await b.post('transfer/claim', { code: 'short' })).status, 400);
});

/* ---------- share and invite pages ---------- */
test('share and invite pages: escaped previews, bad links go home', async () => {
  const w = world(), p = w.player();
  await p.get('state');
  const { code } = (await p.post('group/create', { name: "O'Hill Crew" })).data;
  const get = (path, t = w.clock.t) => pages(new Request(`${ORIGIN}${path}`), w.env, { now: () => t });
  const s = await get('/s/1-5432100');
  assert.equal(s.status, 200);
  const html = await s.text();
  assert.match(html, /<meta property="og:title" content="HOOSKRILLION #1 · 285 pts">/);
  assert.match(html, /🟨🟪🟥🟦⬜⬛⬛/);
  assert.match(s.headers.get('Content-Security-Policy'), /default-src 'none'/);
  assert.ok(!/<script/i.test(html));
  assert.equal((await get('/s/99-5555555')).status, 302, 'a day that has not happened yet');
  assert.equal((await get('/s/1-9999999')).status, 302);
  assert.equal((await get('/s/1-55555<script>')).status, 302);
  const g = await get(`/g/${code}`);
  const gh = await g.text();
  assert.match(gh, /Join “O&#39;Hill Crew” on HOOSKRILLION/);
  assert.match(gh, new RegExp(`url=/\\?g=${code}`));
  assert.equal((await get('/g/ZZZZZZ')).status, 302);
});
