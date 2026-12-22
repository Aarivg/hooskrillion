// Matching behaviour, on the made-up sample bank (so it never depends on the real answers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';
import { SAMPLE_BANK } from './fixtures/sample-bank.mjs';

const { P, match } = load(SAMPLE_BANK);
const ask = (id, raw) => {
  const m = match(P.find((p) => p.id === id), raw);
  return m ? (m.amb ? 'AMBIGUOUS' : m.e.name) : null;
};

test('exact names and aliases', () => {
  assert.equal(ask('cafe', 'lemon leaf'), 'Lemon Leaf');
  assert.equal(ask('cafe', 'BAGELS'), 'Bagel Barn');
  assert.equal(ask('cafe', 'white kettle'), 'The White Kettle');
  assert.equal(ask('halls', 'seven'), 'Hall 7');
  assert.equal(ask('rivals', 'techies'), 'Rival Tech');
});

test('autocorrect fixes close spellings', () => {
  assert.equal(ask('cafe', 'lemon leef'), 'Lemon Leaf');
  assert.equal(ask('cafe', 'Copper Spon'), 'Copper Spoon');
  assert.equal(ask('books', 'the tel tale lantern'), 'The Tell-Tale Lantern');
  assert.equal(ask('rivals', 'Far Colege'), 'Far College');
});

test('unique partial names are accepted', () => {
  assert.equal(ask('books', 'ashton'), 'The Fall of the Tower of Ashton');
  assert.equal(ask('cafe', 'blue moon'), 'Blue Moon Diner');
});

test('ambiguous input asks for more detail', () => {
  assert.equal(ask('cafe', 'pizza'), 'AMBIGUOUS');
  assert.equal(ask('halls', 'north'), 'AMBIGUOUS');
});

test('numbers never autocorrect into other numbers', () => {
  assert.equal(ask('halls', 'hall 71'), 'Hall 71');
  assert.equal(ask('halls', 'hall 17'), 'Hall 17');
  assert.equal(ask('halls', 'hall 77'), null);
});

test('tight lists autocorrect less, blocked words never match, nonsense is rejected', () => {
  assert.equal(ask('greek', 'alpa betta'), null, 'two typos is too far on a tight list');
  assert.equal(ask('greek', 'alpha betta'), 'Alpha Beta');
  assert.equal(ask('greek', 'sigma'), 'AMBIGUOUS');
  assert.equal(ask('rivals', 'home'), null);
  assert.equal(ask('cafe', 'definitely not real'), null);
});
