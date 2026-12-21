import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { P, match } = load();
const ask = (id, raw) => {
  const m = match(P.find((p) => p.id === id), raw);
  return m ? (m.amb ? 'AMBIGUOUS' : m.e.name) : null;
};

test('exact names and aliases', () => {
  assert.equal(ask('corner', 'lemongrass'), 'Lemongrass');
  assert.equal(ask('corner', 'bodos'), "Bodo's Bagels");
  assert.equal(ask('dine', 'O hill'), 'Observatory Hill Dining Hall');
  assert.equal(ask('lib', 'alderman'), 'Shannon Library (formerly Alderman)');
  assert.equal(ask('acc', 'hokies'), 'Virginia Tech');
  assert.equal(ask('av', 'pavilion 7'), 'Pavilion VII');
  assert.equal(ask('sport', "women's rowing"), 'Rowing');
});

test('autocorrect fixes close spellings', () => {
  assert.equal(ask('corner', 'lemon grass'), 'Lemongrass');
  assert.equal(ask('corner', 'White Spott'), 'The White Spot');
  assert.equal(ask('poe', 'the tel tale heart'), 'The Tell-Tale Heart');
  assert.equal(ask('soc', 'sevn society'), 'Seven Society');
  assert.equal(ask('uvapres', 'James Morris Pagx'), 'James Morris Page');
});

test('unique partial names are accepted', () => {
  assert.equal(ask('poe', 'usher'), 'The Fall of the House of Usher');
  assert.equal(ask('pres', 'zach taylor'), 'Zachary Taylor');
});

test('ambiguous input asks for more detail', () => {
  assert.equal(ask('corner', 'pizza'), 'AMBIGUOUS');
  assert.equal(ask('uvapres', 'harrison'), 'AMBIGUOUS');
  assert.equal(ask('county', 'king'), 'AMBIGUOUS');
  assert.equal(ask('greek', 'sigma'), 'AMBIGUOUS');
});

test('wrong answers are rejected', () => {
  assert.equal(ask('acc', 'virginia'), null);
  assert.equal(ask('title', 'field hockey'), null);
  assert.equal(ask('corner', 'definitely not real'), null);
  assert.equal(ask('greek', 'sig ep'), null);
});
