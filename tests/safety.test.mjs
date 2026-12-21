import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { SAFE } = load();
const ok = (n) => SAFE.check(n).ok;

test('ordinary names pass, including ones containing blocked substrings', () => {
  for (const n of ['Aariv', 'Grace O\'Neil', 'José', '李明', 'Hancock', 'Dickinson', 'Essex Hoo',
    'Cocke Hall', 'Badminton', 'therapist', 'cucumber', 'spicy', 'Deanna', 'Modesto', 'UVA fan', 'Lawnie 2027', ''])
    assert.ok(ok(n), n);
});

test('profanity, slurs and disguised spellings are blocked', () => {
  for (const n of ['F.u.c.k', 'fvck', 'sh1t head', 'KKK', 'k k k', 'Dick Johnson']) assert.ok(!ok(n), n);
});

test('links, phone numbers, markup and impersonation are blocked', () => {
  for (const n of ['www.site.com', 'mysite.com', '5715551234', '<script>', 'Admin', 'Admin Joe', 'UVA',
    'UVA Official', 'Hooskrillion', 'Mod', 'a', 'x'.repeat(21)]) assert.ok(!ok(n), n);
});

test('invisible characters are stripped and unsafe names display as Anonymous Hoo', () => {
  assert.equal(SAFE.clean('Aa\u200briv'), 'Aariv');
  assert.equal(SAFE.display('sh1t'), 'Anonymous Hoo');
  assert.equal(SAFE.display('Aariv'), 'Aariv');
});
