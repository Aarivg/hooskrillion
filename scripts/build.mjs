// Builds dist/ for Cloudflare Pages:
//   index.html   markup (site URL filled in, cache-busted asset links, no inline script)
//   app.js       every browser script, wrapped in one block so nothing leaks onto window
//   style.css    the stylesheet
//   assets/, plus _headers, _routes.json and robots.txt from public/
// It also regenerates server/bank.gen.js (matching code only; the answers live in the database).
// The browser bundle is checked to make sure no answer data slipped in.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { bankSource } from './gen-bank.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const out = join(root, 'dist');
const site = JSON.parse(read('site.json')).url;
if (!/^https:\/\/[a-z0-9.-]+\/$/.test(site)) throw new Error('site.json url must look like https://host/');
const host = new URL(site).hostname;
const short = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

writeFileSync(join(root, 'server/bank.gen.js'), bankSource());

let html = read('index.html').replaceAll('%%SITE%%', site);
const block = html.match(/<!-- build:js -->([\s\S]*?)<!-- endbuild -->/);
if (!block) throw new Error('build:js block not found in index.html');
const files = [...block[1].matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const banned = ['js/answers.js', 'js/match.js', 'js/shuffle.js'];
for (const f of files) if (banned.includes(f) || f.startsWith('js/data/')) throw new Error(`${f} holds answer data and must never ship to browsers`);
const js = `'use strict';\n{\n${files.map((f) => `/* ---- ${f} ---- */\n${read(f)}`).join('\n')}}\n`.replaceAll('%%HOST%%', host);

// belt and braces: no answer-bank record may appear in the browser bundle. When the owner's private copy
// of the bank is on this machine, also check that none of its rarer answers leaked in.
if (/[A-Za-z)'.]\|[1-6](\||;|`)/.test(js)) throw new Error('answer-bank records leaked into app.js');
const privateBank = join(root, 'private/bank.json');
if (existsSync(privateBank)) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rare = JSON.parse(readFileSync(privateBank, 'utf8')).flatMap((p) => p.a.split(';').map((r) => r.split('|')))
    .filter((f) => +f[1] >= 4 && f[0].length >= 6).map((f) => f[0]);
  const seen = rare.filter((n) => new RegExp(`(^|[^\\w])${esc(n)}([^\\w]|$)`).test(js));
  if (seen.length) throw new Error(`answers leaked into app.js: ${seen.join(', ')}`);
}

const css = read('css/style.css');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'app.js'), js);
writeFileSync(join(out, 'style.css'), css);
html = html.replace(block[0], `<script src="/app.js?v=${short(js)}" defer></script>`)
  .replace('<link rel="stylesheet" href="css/style.css">', `<link rel="stylesheet" href="/style.css?v=${short(css)}">`);
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) throw new Error('inline <script> found; the CSP forbids it');
writeFileSync(join(out, 'index.html'), html);
if (existsSync(join(root, 'assets'))) cpSync(join(root, 'assets'), join(out, 'assets'), { recursive: true });
cpSync(join(root, 'public'), out, { recursive: true });
console.log(`dist/: index.html, app.js (${files.length} scripts, ${(js.length / 1024).toFixed(1)} KB), style.css · site ${site}`);
