// Checks the answer bank's shape. Runs on the real bank when private/bank.json is here, else the sample.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';
import { BANK, USING_REAL_BANK } from './bank-source.mjs';

const { P, norm, validPrompt } = load();
test(`bank under test: ${USING_REAL_BANK ? 'the real bank (private/bank.json)' : 'the made-up sample bank'}`, () => assert.ok(P.length >= 21));

test('every prompt loads, ids are unique, order is kept', () => {
  assert.equal(P.length, BANK.length, 'a prompt failed validation');
  assert.deepEqual([...P].map((p) => p.id), BANK.map((p) => p.id));
  assert.equal(new Set(BANK.map((p) => p.id)).size, BANK.length);
});

test('each prompt has exactly one gem and only valid tiers', () => {
  for (const p of BANK) {
    const raw = p.a.split(';').map((r) => +r.split('|')[1]);
    assert.ok(raw.every((t) => t >= 1 && t <= 6), `${p.id}: tiers must be 1-6`);
    assert.equal(raw.filter((t) => t === 6).length, 1, `${p.id}: exactly one gem`);
  }
});

test('malformed prompts are rejected', () => {
  assert.equal(validPrompt({ id: 'x', q: 'Q', a: 'A|1;B|2' }), false, 'no gem');
  assert.equal(validPrompt({ id: 'x', q: 'Q', a: 'A|6;B|6' }), false, 'two gems');
  assert.equal(validPrompt({ id: 'x', q: 'Q', a: 'A|9;B|6' }), false, 'bad tier');
  assert.equal(validPrompt(null), false);
  assert.equal(validPrompt({ id: 'x', q: 'Q', a: 'A|1;B|6' }), true);
});

test('answer names are unique within a prompt', () => {
  for (const p of P) {
    const names = p.list.map((e) => norm(e.name));
    assert.equal(new Set(names).size, names.length, `${p.id}: duplicate answer`);
  }
});

test('no alias points at two different answers', () => {
  for (const p of P) {
    const seen = new Map();
    for (const [k, e] of p.keys) {
      if (seen.has(k)) assert.equal(seen.get(k), e, `${p.id}: "${k}" is ambiguous`);
      seen.set(k, e);
    }
  }
});

test('bank tiers fold onto the five displayed tiers', () => {
  for (const p of P) for (const e of p.list) assert.ok(e.tier >= 1 && e.tier <= 5);
});
