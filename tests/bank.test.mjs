import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { P, PROMPT_ORDER, norm } = load();

test('every prompt is loaded, in the locked order', () => {
  assert.equal(P.length, PROMPT_ORDER.length);
  assert.deepEqual([...P].map((p) => p.id), [...PROMPT_ORDER]);
  assert.equal(new Set(PROMPT_ORDER).size, PROMPT_ORDER.length, 'prompt ids are unique');
});

test('each prompt has exactly one gem and only valid tiers', () => {
  for (const p of P) {
    const raw = p.a.split(';').map((r) => +r.split('|')[1]);
    assert.ok(raw.every((t) => t >= 1 && t <= 6), `${p.id}: tiers must be 1-6`);
    assert.equal(raw.filter((t) => t === 6).length, 1, `${p.id}: exactly one gem`);
  }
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

test('the old Too Clever tier is folded into Tour Guide', () => {
  for (const p of P) for (const e of p.list) assert.ok(e.tier >= 1 && e.tier <= 5);
});
