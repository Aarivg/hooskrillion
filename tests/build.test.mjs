// The browser bundle must never carry the answer bank, and every page must ship with the security headers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { P, setBank } from '../server/bank.gen.js';
import { BANK } from './bank-source.mjs';

setBank(BANK);

execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: 'pipe' });
const app = readFileSync('dist/app.js', 'utf8'), html = readFileSync('dist/index.html', 'utf8'), headers = readFileSync('dist/_headers', 'utf8');

test('no rare answer reaches the browser', () => {
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const p of P) for (const e of p.list) if (e.tier >= 3 && e.name.length >= 6) assert.ok(!new RegExp(`(^|\\W)${esc(e.name)}(\\W|$)`).test(app), e.name);
  assert.ok(!/setBank|prepPrompt|planDay|pick7/.test(app), 'no bank or scheduling code in the browser');
  assert.ok(!html.includes('|5|') && !html.includes('|6|'));
});

test('strict CSP, no inline scripts, only /api/* and the share and invite pages run server code', () => {
  assert.match(headers, /script-src 'self' https:\/\/gc\.zgo\.at;/);
  assert.match(headers, /frame-ancestors 'none'/);
  assert.match(headers, /Strict-Transport-Security/);
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html));
  assert.deepEqual(JSON.parse(readFileSync('dist/_routes.json', 'utf8')).include, ['/api/*', '/s/*', '/g/*']);
  assert.match(headers, /manifest-src 'self'/);
});
