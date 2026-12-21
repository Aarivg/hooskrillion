// Loads the game's pure logic (no DOM) into a sandbox so tests can call it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['js/tiers.js', 'js/answers.js', 'js/data/grounds.js', 'js/data/culture.js', 'js/data/virginia.js',
  'js/util.js', 'js/match.js', 'js/daily.js', 'js/storage.js', 'js/safety.js'];

export function load({ now } = {}) {
  const ctx = { console };
  if (now) {
    const RealDate = Date;
    ctx.Date = class extends RealDate {
      constructor(...a) { super(...(a.length ? a : [now])); }
      static now() { return new RealDate(now).getTime(); }
    };
  }
  vm.createContext(ctx);
  const src = files.map((f) => readFileSync(join(root, f), 'utf8')).join('\n;\n');
  return vm.runInContext(`${src}\n;({P,TIERS,TMAP,PROMPT_ORDER,match,norm,SAFE,pick7,hash,GRP,TODAY,DAYNUM})`, ctx);
}
