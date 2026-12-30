import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';
import { USING_REAL_BANK } from './bank-source.mjs';
import { dayKey, dayNum } from '../server/app.js';

test('launch day (#1, Dec 21 2026) keeps the prompts players already saw', { skip: !USING_REAL_BANK && 'needs the real bank' }, () => {
  assert.equal(dayNum('2026-12-21'), 1);
  const { planDay } = load();
  assert.deepEqual(Array.from(planDay('2026-12-21', [])), ['venue', 'uvapres', 'title', 'dine', 'soc', 'acc', 'city']);
});

test('the day rolls over at midnight in Charlottesville, not UTC', () => {
  assert.equal(dayKey(Date.parse('2026-12-22T04:59:59Z')), '2026-12-21');
  assert.equal(dayKey(Date.parse('2026-12-22T05:00:00Z')), '2026-12-22');
  assert.equal(dayKey(Date.parse('2027-07-04T03:59:59Z')), '2027-07-03');   // daylight time: UTC-4
  assert.equal(dayKey(Date.parse('2027-07-04T04:00:00Z')), '2027-07-04');
  assert.equal(dayNum('2027-12-21'), 366);
});

test('a year of days: 7 distinct prompts, no group pairs, every prompt rests between uses', () => {
  const { P, planDay, GROUPS } = load();
  const byId = new Map(P.map((p) => [p.id, p]));
  const live = P.filter((p) => !p.off).length;
  const rest = Math.max(1, Math.min(10, Math.floor((live - 21) / 7))) + 1;   // 7 days with the 64 prompts in rotation
  const days = [], seen = new Map();
  const d = new Date(Date.UTC(2026, 11, 21));
  for (let k = 0; k < 365; k++, d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    const ids = Array.from(planDay(key, days.slice().reverse()));
    assert.equal(new Set(ids).size, 7, key);
    if (k) {
      const groups = ids.map((id) => byId.get(id).g || GROUPS[id]).filter(Boolean);
      const lv = ids.map((id) => byId.get(id).lvl || 2);
      if (live >= 40) {
        assert.ok(lv.filter((l) => l === 1).length >= 4, `${key}: at least four easy prompts`);
        assert.equal(lv[0], 1, `${key}: opens on an easy prompt`);
      }
      assert.ok(lv.filter((l) => l === 3).length <= 1, `${key}: at most one hard prompt`);
      for (const id of ids) assert.ok(!byId.get(id).off, `${key}: ${id} is switched off`);
      assert.equal(new Set(groups).size, groups.length, `${key}: two prompts from one group`);
    }
    for (const id of ids) { if (seen.has(id)) assert.ok(k - seen.get(id) >= rest, `${id} back after ${k - seen.get(id)} days`); seen.set(id, k); }
    days.push(ids);
  }
  assert.equal([...seen.keys()].filter((id) => !byId.get(id).off).length, live, 'every prompt in rotation gets used');
});
