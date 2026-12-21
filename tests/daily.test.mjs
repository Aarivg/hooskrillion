import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

test('launch day (#1, Dec 21 2026) keeps the prompts players already saw', () => {
  const { P, pick7, hash, TODAY, DAYNUM } = load({ now: '2026-12-21T12:00:00' });
  assert.equal(TODAY, '2026-12-21');
  assert.equal(DAYNUM, 1);
  assert.deepEqual(Array.from(pick7(hash('hoos' + TODAY)), (i) => P[i].id),
    ['venue', 'uvapres', 'title', 'dine', 'soc', 'acc', 'city']);
});

test('every day for a year has 7 distinct prompts and no overlapping pair', () => {
  const { P, pick7, hash, GRP } = load();
  const d = new Date(2026, 11, 21);
  for (let i = 0; i < 365; i++, d.setDate(d.getDate() + 1)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const ids = pick7(hash('hoos' + key)).map((x) => P[x].id);
    assert.equal(new Set(ids).size, 7, key);
    const groups = ids.map((id) => GRP[id]).filter(Boolean);
    assert.equal(new Set(groups).size, groups.length, `${key}: overlapping prompts`);
  }
});
