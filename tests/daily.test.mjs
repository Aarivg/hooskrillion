import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';
import { dayKey, dayNum, orderFor } from '../server/app.js';
import { P } from '../server/bank.gen.js';

test('launch day (#1, Dec 21 2026) keeps the prompts players already saw', () => {
  assert.equal(dayNum('2026-12-21'), 1);
  assert.deepEqual(orderFor('2026-12-21').map((i) => P[i].id), ['venue', 'uvapres', 'title', 'dine', 'soc', 'acc', 'city']);
});

test('the day rolls over at midnight in Charlottesville, not UTC', () => {
  assert.equal(dayKey(Date.parse('2026-12-22T04:59:59Z')), '2026-12-21');
  assert.equal(dayKey(Date.parse('2026-12-22T05:00:00Z')), '2026-12-22');
  assert.equal(dayKey(Date.parse('2027-07-04T03:59:59Z')), '2027-07-03');   // daylight time: UTC-4
  assert.equal(dayKey(Date.parse('2027-07-04T04:00:00Z')), '2027-07-04');
  assert.equal(dayNum('2027-12-21'), 366);
});

test('every day for a year has 7 distinct prompts and no overlapping pair', () => {
  const { P, pick7, hash, GRP } = load();
  const d = new Date(Date.UTC(2026, 11, 21));
  for (let i = 0; i < 365; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    const ids = pick7(hash('hoos' + key)).map((x) => P[x].id);
    assert.equal(new Set(ids).size, 7, key);
    const groups = ids.map((id) => GRP[id]).filter(Boolean);
    assert.equal(new Set(groups).size, groups.length, `${key}: overlapping prompts`);
  }
});
