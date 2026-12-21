// Builds dist/index.html: one self-contained file (CSS and every script inlined)
// for hosts that serve a single page, plus assets/ (link-preview image). The scripts are wrapped in one block so
// nothing leaks onto window when they share a <script>.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

let html = read('index.html');

const css = read('css/style.css');
html = html.replace('<link rel="stylesheet" href="css/style.css">', `<style>\n${css}</style>`);

const block = html.match(/<!-- build:js -->([\s\S]*?)<!-- endbuild -->/);
if (!block) throw new Error('build:js block not found in index.html');
const files = [...block[1].matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
if (!files.length) throw new Error('no scripts listed in build:js block');

const js = files.map((f) => {
  const src = read(f);
  if (/<\/script/i.test(src)) throw new Error(`${f} contains "</script", which would break inlining`);
  return `/* ---- ${f} ---- */\n${src}`;
}).join('\n');

html = html.replace(block[0], `<script>\n{\n${js}}\n</script>`);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), html);
if (existsSync(join(root, 'assets'))) cpSync(join(root, 'assets'), join(root, 'dist/assets'), { recursive: true });
writeFileSync(join(root, 'dist/.nojekyll'), '');
console.log(`dist/index.html: ${files.length} scripts inlined, ${(html.length / 1024).toFixed(1)} KB`);
